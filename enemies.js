// Commercial-Grade Procedural 3D Mecha, Fighter & Warship Sculpting Library ("enemies.js")
// Uses lofted multi-section stealth hulls, beveled ExtrudeGeometry airfoils/armor plates,
// LatheGeometry aerodynamic nacelles/radomes, baked geometric cavity AO, and clearcoat paint(5).
// Every enemy class merges into just 2 cached BufferGeometries (1 armor hull + 1 emissive glow) = 2 draw calls!
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { PI, sin, cos, max, min } = Math
const _col = new T.Color()

// Stamp uniform vertex color + geometric cavity AO onto any BufferGeometry
function prep(geo, hex, aoMin = 0.68, aoMax = 1.0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone()
  g.computeVertexNormals()
  const pos = g.attributes.position
  const norm = g.attributes.normal
  const n = pos.count
  const cols = new Float32Array(n * 3)
  const aos = new Float32Array(n)
  _col.setHex(hex)
  for (let i = 0; i < n; i++) {
    const ny = norm ? norm.getY(i) : 0.5
    // Subtle sky-facing AO lift + underside cavity darkening for rich anime mecha depth
    const a = aoMin + (aoMax - aoMin) * (0.5 + 0.5 * max(-1, min(1, ny)))
    cols[i * 3] = _col.r
    cols[i * 3 + 1] = _col.g
    cols[i * 3 + 2] = _col.b
    aos[i] = a
  }
  g.setAttribute('color', new T.BufferAttribute(cols, 3))
  g.setAttribute('ao', new T.BufferAttribute(aos, 1))
  // Strip UVs if present so mergeGeometries never mismatches attribute sets
  if (g.attributes.uv) g.deleteAttribute('uv')
  return g
}

function xf(geo, tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new T.Matrix4()
  const q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
  m.compose(new T.Vector3(tx, ty, tz), q, new T.Vector3(sx, sy, sz))
  geo.applyMatrix4(m)
  return geo
}

// True multi-section lofted stealth hull (connects N rings of M [x,y] points at z_i, with clean end caps!)
function loftHull(rings, hex, aoMin = 0.64) {
  const verts = []
  const ringLen = rings[0].pts.length
  const pushTri = (a, b, c) => { verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]) }
  const pt3 = (r, j) => [r.pts[j][0], r.pts[j][1], r.z]

  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i], r1 = rings[i + 1]
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen
      const a = pt3(r0, j), b = pt3(r0, jn), c = pt3(r1, jn), d = pt3(r1, j)
      pushTri(a, c, b)
      pushTri(a, d, c)
    }
  }
  // Cap start (facing -Z or +Z depending on ring order) and end cleanly
  const cap = (r, flip) => {
    let cx = 0, cy = 0
    for (const p of r.pts) { cx += p[0]; cy += p[1] }
    cx /= ringLen; cy /= ringLen
    const ctr = [cx, cy, r.z]
    for (let j = 0; j < ringLen; j++) {
      const a = pt3(r, j), b = pt3(r, (j + 1) % ringLen)
      if (flip) pushTri(ctr, b, a)
      else pushTri(ctr, a, b)
    }
  }
  cap(rings[0], false)
  cap(rings[rings.length - 1], true)

  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  return prep(g, hex, aoMin, 1.0)
}

// Beveled 2D polygon extrusion (real swept wings, sloped armor plates, angled superstructures, curved blades!)
function extrudePoly(pts2D, depth, bevel = 0.08, hex = 0x364458, aoMin = 0.68) {
  const sh = new T.Shape()
  sh.moveTo(pts2D[0][0], pts2D[0][1])
  for (let i = 1; i < pts2D.length; i++) sh.lineTo(pts2D[i][0], pts2D[i][1])
  sh.closePath()
  const g = new T.ExtrudeGeometry(sh, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  })
  g.translate(0, 0, -depth * 0.5)
  return prep(g, hex, aoMin, 1.0)
}

// Smooth revolved aerodynamic body (jet nacelles, radomes, turret domes, reactor bells!)
function lathePart(pts, segs = 12, hex = 0x2a3648, aoMin = 0.66) {
  const v2 = pts.map(([r, y]) => new T.Vector2(max(0.001, r), y))
  const g = new T.LatheGeometry(v2, segs)
  return prep(g, hex, aoMin, 1.0)
}

function cylPart(rTop, rBot, h, segs, hex, aoMin = 0.66) {
  return prep(new T.CylinderGeometry(rTop, rBot, h, segs), hex, aoMin, 1.0)
}

function spherePart(r, ws, hs, hex, aoMin = 0.72) {
  return prep(new T.SphereGeometry(r, ws, hs), hex, aoMin, 1.0)
}

function torusPart(R, r, rs, ts, hex, aoMin = 0.70) {
  return prep(new T.TorusGeometry(R, r, rs, ts), hex, aoMin, 1.0)
}

// Helper: mirror 2D polygon across X while preserving valid winding
function mirrorPoly(pts2D, s) {
  return s > 0 ? pts2D : pts2D.slice().reverse().map(([x, y]) => [-x, y])
}

// Helper: add symmetric left/right beveled wing or armor plate
function addMirror(list, builder) {
  list.push(builder(1))
  list.push(builder(-1))
}

// Helper: horizontal beveled airfoil/wing (pts2D in [spanX, fwdZ] for right wing s=+1)
function wing(pts2D, thick, bevel, hex, s, tx, ty, tz, dihedral = 0, pitch = 0) {
  const g = xf(extrudePoly(mirrorPoly(pts2D, s), thick, bevel, hex), 0, 0, 0, PI / 2, 0, 0)
  return xf(g, tx, ty, tz, pitch, 0, s * dihedral)
}

// ============================================================================
// 1. AEGIS SKY-DESTROYER CRUISER ("铁穹空天驱逐舰")
// True sci-fi naval destroyer silhouette: lofted stealth clipper-bow wedge hull,
// stepped command superstructure, 4 twin-barrel rail turrets, swept naval fins,
// quad lathe ion nacelles, glowing cyan grav-lift chines & amber bridge windows!
// ============================================================================
function buildCruiser() {
  const armor = [], glow = []
  const hullDk = 0x263142, hullMid = 0x3b4b61, hullLt = 0xdbe3ee, accent = 0xc82b3f, gold = 0xe8a832, gunDk = 0x1a2230
  const cyan = 0x42f0ff, amber = 0xffc63a, redG = 0xff3b54

  // A. Lofted 7-station stealth faceted warship hull (z from -6.2 stern to +9.8 sharp clipper prow!)
  const ring = (z, wTop, wMid, wBot, yTop, yMid, yBot) => ({
    z,
    pts: [
      [-wTop, yTop], [wTop, yTop],
      [wMid, yMid], [wBot, yBot],
      [-wBot, yBot], [-wMid, yMid],
    ],
  })
  armor.push(loftHull([
    ring(-6.2, 1.65, 2.35, 1.55, 0.95, 0.0, -1.05),
    ring(-3.8, 2.15, 3.15, 2.10, 1.18, 0.05, -1.25),
    ring( 0.4, 2.45, 3.55, 2.35, 1.28, 0.08, -1.35),
    ring( 4.2, 1.85, 2.75, 1.75, 1.15, 0.06, -1.15),
    ring( 7.2, 0.95, 1.55, 0.85, 0.85, 0.05, -0.78),
    ring( 9.6, 0.16, 0.34, 0.14, 0.42, 0.08, -0.22),
  ], hullMid, 0.60))

  // B. Recessed armored upper stealth foredeck & matte-white naval hull striping
  armor.push(loftHull([
    ring(-5.2, 1.45, 1.75, 1.65, 1.42, 1.25, 1.15),
    ring( 0.8, 1.95, 2.25, 2.15, 1.55, 1.36, 1.25),
    ring( 5.0, 1.25, 1.52, 1.42, 1.38, 1.22, 1.12),
    ring( 7.6, 0.42, 0.62, 0.54, 1.05, 0.90, 0.82),
  ], hullDk, 0.64))
  // Split armored bow prong fins (tucked snugly along the clipper prow!)
  addMirror(armor, s => xf(extrudePoly([[0, 0], [3.4, 0.16], [4.4, 0.46], [1.3, 0.84], [-0.4, 0.58]], 0.44, 0.07, hullLt), s * 0.86, 0.14, 5.8, 0, -PI / 2, 0))
  addMirror(armor, s => xf(extrudePoly([[0, 0], [2.8, 0.10], [3.6, 0.34], [1.1, 0.54], [-0.2, 0.36]], 0.30, 0.05, accent), s * 1.12, 0.32, 5.1, 0, -PI / 2, 0))

  // C. Stepped Raked Naval Command Bridge Superstructure (swept stealth pagoda — NOT a cube!)
  armor.push(xf(extrudePoly([[-2.2, 0], [2.4, 0], [1.5, 1.35], [-1.7, 1.35]], 2.1, 0.12, hullDk), 0, 1.45, -1.6, 0, PI / 2, 0))
  armor.push(xf(extrudePoly([[-1.45, 0], [1.55, 0], [0.95, 1.15], [-1.15, 1.15]], 1.45, 0.09, hullMid), 0, 2.75, -2.0, 0, PI / 2, 0))
  armor.push(xf(extrudePoly([[-0.95, 0], [1.15, 0], [0.75, 0.72], [-0.85, 0.72]], 1.85, 0.07, hullLt), 0, 3.72, -2.1, 0, PI / 2, 0))
  // Panoramic recessed amber command bridge windows
  glow.push(xf(extrudePoly([[-0.82, 0], [0.82, 0], [0.68, 0.30], [-0.68, 0.30]], 0.28, 0.02, amber), 0, 3.84, -1.05))
  // Swept aft communications & radar mast
  armor.push(xf(cylPart(0.14, 0.34, 2.4, 8, gunDk), 0, 4.95, -2.55, -0.22, 0, 0))
  armor.push(xf(extrudePoly([[-1.55, -0.14], [1.55, -0.14], [1.25, 0.18], [-1.25, 0.18]], 0.22, 0.03, hullLt), 0, 5.65, -2.82))

  // D. 4 Detailed Twin-Barrel Naval Rail-Turrets (sloped faceted domes + twin long tapered barrels!)
  const addTurret = (tx, ty, tz, sc = 1.0, yaw = 0) => {
    const base = xf(cylPart(0.76 * sc, 0.92 * sc, 0.34 * sc, 8, gunDk), tx, ty, tz, 0, yaw, 0)
    const dome = xf(extrudePoly([[-0.72 * sc, 0], [0.82 * sc, 0], [0.46 * sc, 0.56 * sc], [-0.58 * sc, 0.52 * sc]], 1.12 * sc, 0.07 * sc, hullMid), tx, ty + 0.14 * sc, tz, 0, yaw + PI / 2, 0)
    armor.push(base, dome)
    for (const sx of [-0.26 * sc, 0.26 * sc]) {
      const b = xf(cylPart(0.08 * sc, 0.13 * sc, 2.35 * sc, 6, gunDk), 0, 0.34 * sc, 1.35 * sc, PI / 2, 0, 0)
      const ox = sx * cos(yaw), oz = -sx * sin(yaw)
      armor.push(xf(b, tx + ox, ty, tz + oz, 0, yaw, 0))
    }
  }
  addTurret(0, 1.52, 3.65, 1.05, 0)      // Fore A-Turret
  addTurret(0, 1.92, 1.35, 1.00, 0)      // Superfiring B-Turret
  addTurret(0, 1.38, -4.35, 0.92, PI)    // Aft X-Turret
  addMirror(armor, s => xf(extrudePoly([[-0.45, 0], [0.55, 0], [0.35, 0.42], [-0.35, 0.42]], 0.78, 0.05, accent), s * 2.55, 0.88, 1.15, 0, PI / 2, 0))

  // E. Swept Armored Lateral Stabilizer Fins & Cantilevered Ventral Keel Fins (true symmetric airfoils!)
  addMirror(armor, s => wing([[0, 0.35], [2.95, -1.35], [3.45, -2.35], [0.65, -2.15], [-0.35, -0.45]], 0.26, 0.05, hullMid, s, s * 2.65, -0.05, -0.65, 0.08))
  addMirror(armor, s => wing([[0, 0.2], [2.05, -0.95], [2.35, -1.75], [0.25, -1.35]], 0.22, 0.04, accent, s, s * 2.25, -0.58, -3.35, -0.26))
  // Sculpted ventral armored keel blade
  armor.push(xf(extrudePoly([[-2.2, 0], [3.6, 0], [1.4, -1.15], [-2.8, -0.92]], 0.42, 0.07, hullDk), 0, -1.15, 0.2, 0, PI / 2, 0))

  // F. Quad Tapered Lathe Ion Engine Nacelles + Luminous Glow Vents & Bow Prism Cannon!
  const nacellePts = [[0.42, -1.8], [0.78, -1.4], [0.92, -0.2], [0.85, 1.2], [0.52, 2.0], [0.08, 2.4]]
  addMirror(armor, s => xf(lathePart(nacellePts, 10, gunDk), s * 1.65, 0.15, -5.2, PI / 2, 0, 0))
  addMirror(armor, s => xf(lathePart(nacellePts, 10, hullDk), s * 3.15, -0.18, -3.1, PI / 2, 0, 0, 0.85, 0.85, 0.85))
  // Glowing engine thruster cores + cyan bow prism + lateral grav-chines + ventral grav-ring + VLS hatches
  addMirror(glow, s => xf(cylPart(0.36, 0.36, 0.2, 10, cyan), s * 1.65, 0.15, -7.02, PI / 2, 0, 0))
  addMirror(glow, s => xf(cylPart(0.30, 0.30, 0.2, 10, cyan), s * 3.15, -0.18, -4.65, PI / 2, 0, 0))
  glow.push(xf(cylPart(0.42, 0.54, 1.35, 10, cyan), 0, 0.14, 7.85, PI / 2, 0, 0))
  glow.push(xf(torusPart(1.35, 0.16, 6, 16, cyan), 0, -1.35, 0.8, PI / 2, 0, 0))
  addMirror(glow, s => xf(cylPart(0.11, 0.11, 6.2, 6, cyan), s * 3.38, 0.05, 0.4, PI / 2, 0, 0))
  addMirror(glow, s => xf(extrudePoly([[-0.35, -0.8], [0.35, -0.8], [0.35, 0.8], [-0.35, 0.8]], 0.12, 0.01, redG), s * 1.15, 1.48, 2.4, PI / 2, 0, 0))

  return { armor: mergeGeometries(armor, false), glow: mergeGeometries(glow, false) }
}

// ============================================================================
// 2. SIEGE ARTILLERY BARGE ("重炮轰击舰")
// Twin-hull catamaran armored artillery ship + massive elevated twin hydraulic
// plasma mortar turret, glowing amber plasma ammo drum & swept outriggers!
// ============================================================================
function buildArtilleryBarge() {
  const armor = [], glow = []
  const dk = 0x222938, mid = 0x3b465c, rust = 0xc44820, lt = 0xdbe2ec, gun = 0x181d28, amber = 0xff9b28, gold = 0xffcf33

  const pRing = (z, w, h) => ({ z, pts: [[-w * 0.72, h], [w * 0.72, h], [w, 0], [w * 0.68, -h], [-w * 0.68, -h], [-w, 0]] })
  // Twin sculpted tapered catamaran hulls
  addMirror(armor, s => xf(loftHull([
    pRing(-4.4, 0.92, 0.82),
    pRing(-1.6, 1.18, 1.02),
    pRing( 2.2, 1.10, 0.96),
    pRing( 4.6, 0.56, 0.62),
    pRing( 5.8, 0.14, 0.22),
  ], dk, 0.62), s * 2.15, -0.25, 0))
  // Connecting beveled armored bridge-deck + sloped glacis
  armor.push(xf(extrudePoly([[-2.2, -0.52], [2.2, -0.52], [1.85, 0.62], [-1.85, 0.62]], 5.2, 0.12, mid), 0, 0.25, -0.4))
  // Elevated heavy dorsal mortar turret cradle (faceted armored gunhouse)
  armor.push(xf(cylPart(1.55, 1.85, 0.45, 10, gun), 0, 0.95, -0.6))
  armor.push(xf(extrudePoly([[-1.45, 0], [1.65, 0], [1.15, 1.25], [-1.25, 1.25]], 2.45, 0.12, rust), 0, 1.15, -0.75, 0, PI / 2, 0))
  // Massive twin elevated heavy plasma mortar barrels with recoil shrouds & flared muzzles!
  const barrelPts = [[0.34, 0], [0.42, 0.6], [0.30, 1.8], [0.26, 3.6], [0.40, 4.1], [0.34, 4.35]]
  addMirror(armor, s => xf(lathePart(barrelPts, 10, gun), s * 0.88, 1.55, 0.35, PI / 2 - 0.18, 0, 0))
  addMirror(glow, s => xf(cylPart(0.28, 0.28, 0.45, 8, gold), s * 0.88, 2.32, 4.55, PI / 2 - 0.18, 0, 0))
  // Glowing amber dorsal plasma ammo-drum weak point!
  glow.push(xf(cylPart(0.88, 0.88, 2.05, 12, amber), 0, 1.72, -2.05, 0, 0, PI / 2))
  armor.push(xf(torusPart(0.96, 0.11, 6, 14, lt), 0, 1.72, -2.05, 0, PI / 2, 0))
  // Swept outrigger stabilizer wings + aft engine bells
  addMirror(armor, s => wing([[0, 0.15], [1.95, -0.85], [2.25, -1.72], [0.25, -1.42]], 0.24, 0.04, lt, s, s * 3.05, -0.15, -1.7, 0.14))
  const engPts = [[0.38, -1.2], [0.72, -0.8], [0.82, 0.5], [0.45, 1.4]]
  addMirror(armor, s => xf(lathePart(engPts, 10, gun), s * 2.15, -0.25, -4.6, PI / 2, 0, 0))

  return { armor: mergeGeometries(armor, false), glow: mergeGeometries(glow, false) }
}

// ============================================================================
// 3. VIPER HEAVY ASSAULT GUNSHIP ("毒蛇重装炮艇")
// Lofted stealth shark-nose attack VTOL hull, tandem amber cockpit canopy,
// chin 3-barrel rotary gun, swept rocket wings & twin tilted ducted rotors!
// ============================================================================
function buildGunship() {
  const armor = [], glow = []
  const dk = 0x263344, mid = 0x3e5068, accent = 0xc43c24, gun = 0x19202d, amber = 0xffa62e, cyan = 0x42e8ff, redG = 0xff3b54

  const gRing = (z, wt, wm, wb, yt, ym, yb) => ({ z, pts: [[-wt, yt], [wt, yt], [wm, ym], [wb, yb], [-wb, yb], [-wm, ym]] })
  // Lofted shark-nose armored gunship fuselage -> tapered tail boom
  armor.push(loftHull([
    gRing(-4.8, 0.16, 0.24, 0.16, 0.48, 0.22, 0.05),
    gRing(-2.4, 0.34, 0.48, 0.34, 0.72, 0.25, -0.18),
    gRing(-0.6, 0.85, 1.22, 0.92, 1.05, 0.18, -0.68),
    gRing( 1.5, 0.82, 1.18, 0.88, 0.92, 0.12, -0.68),
    gRing( 3.2, 0.46, 0.78, 0.56, 0.42, -0.02, -0.52),
    gRing( 4.1, 0.12, 0.24, 0.16, 0.05, -0.12, -0.28),
  ], dk, 0.64))

  // Tandem sculpted amber armored canopy + dorsal turbine cowling
  glow.push(xf(spherePart(0.76, 10, 8, amber), 0, 0.58, 1.85, 0.22, 0, 0, 0.92, 0.52, 1.65))
  armor.push(xf(lathePart([[0.42, -1.6], [0.76, -1.0], [0.82, 0.6], [0.46, 1.4]], 10, mid), 0, 0.98, -0.25, PI / 2, 0, 0))
  // Swept-back vertical tail fin + T-tail horizontal stabilizer
  armor.push(xf(extrudePoly([[-0.55, 0], [0.65, 0], [1.22, 1.55], [0.38, 1.55]], 0.18, 0.03, mid), 0, 0.42, -4.35, 0, PI / 2, 0))
  armor.push(xf(extrudePoly([[-1.25, -0.22], [1.25, -0.22], [0.88, 0.34], [-0.88, 0.34]], 0.12, 0.02, accent), 0, 1.85, -4.92, PI / 2, 0, 0))
  // Chin spherical turret + 3-barrel rotary autocannon
  armor.push(xf(spherePart(0.36, 8, 6, gun), 0, -0.68, 2.55))
  for (let k = 0; k < 3; k++) {
    const a = k * PI * 2 / 3
    armor.push(xf(cylPart(0.05, 0.055, 1.45, 6, gun), cos(a) * 0.11, -0.72 + sin(a) * 0.11, 3.25, PI / 2, 0, 0))
  }
  // Swept anhedral weapon stub-wings + cylindrical rocket pods + twin aerodynamic ducted VTOL rotors!
  addMirror(armor, s => wing([[0, 0.25], [2.45, -0.42], [2.65, -1.12], [0.35, -1.15]], 0.20, 0.04, mid, s, s * 0.95, 0.18, 0.55, -0.10))
  addMirror(armor, s => xf(cylPart(0.38, 0.40, 1.55, 10, accent), s * 1.95, -0.34, 0.35, PI / 2, 0, 0))
  addMirror(glow, s => xf(cylPart(0.32, 0.32, 0.12, 10, redG), s * 1.95, -0.34, 1.15, PI / 2, 0, 0))
  const ductPts = [[1.05, -0.36], [1.24, -0.24], [1.28, 0.12], [1.14, 0.36], [0.95, 0.28], [0.98, -0.26]]
  addMirror(armor, s => xf(lathePart(ductPts, 16, dk), s * 3.45, 0.32, 0.05, 0.12, 0, s * -0.18))
  addMirror(glow, s => xf(cylPart(0.92, 0.92, 0.06, 14, cyan), s * 3.45, 0.32, 0.05, 0.12, 0, s * -0.18))

  return { armor: mergeGeometries(armor, false), glow: mergeGeometries(glow, false) }
}

// ============================================================================
// 4. CRIMSON VANGUARD RIVAL MECH ("赤骸重甲统帅")
// True sculpted Gundam / Armored-Core rival mecha: multi-section lofted hexagonal
// armored chest & tapered limbs, spherical/cylindrical joints, layered curved
// shoulder pauldrons, rail-lance + faceted kite shield & swept wing-binders!
// ============================================================================
function buildVanguard() {
  const armor = [], glow = []
  const frame = 0x222736, crim = 0xc62238, dkCrim = 0x8a182a, lt = 0xe6ecf5, gold = 0xffc638, gun = 0x1a1f2b, cyan = 0x42f4ff, redG = 0xff3b54

  // Helper: lofted vertical armored limb/torso segment (along Y axis via X-Z cross-sections)
  const loftY = (sec, hex, aoMin = 0.64) => xf(loftHull(sec.map(([y, rx, rz]) => ({
    z: y,
    pts: [[-rx * 0.65, rz], [rx * 0.65, rz], [rx, 0], [rx * 0.65, -rz], [-rx * 0.65, -rz], [-rx, 0]],
  })), hex, aoMin), 0, 0, 0, -PI / 2, 0, 0)

  // A. Sculpted Armored Torso: angled hexagonal chest carapace + recessed hydraulic abdomen + waist skirts
  armor.push(loftY([[0.20, 0.68, 0.56], [0.58, 1.06, 0.84], [1.18, 1.18, 0.88], [1.46, 0.86, 0.62]], crim, 0.62))
  // Recessed cockpit sternum keel & twin angled chest intakes
  armor.push(loftY([[0.38, 0.42, 0.34], [0.95, 0.48, 0.42], [1.32, 0.34, 0.28]], lt, 0.70))
  armor[armor.length - 1] = xf(armor[armor.length - 1], 0, 0, 0.64)
  addMirror(armor, s => xf(cylPart(0.18, 0.24, 0.38, 8, gun), s * 0.68, 0.92, 0.66, PI / 2 + 0.22, s * -0.18, 0))
  // Tapered hydraulic waist spine + armored hip skirt tassets
  armor.push(xf(lathePart([[0.46, -0.45], [0.38, -0.15], [0.54, 0.25]], 10, frame), 0, -0.05, 0))
  armor.push(loftY([[-0.65, 0.82, 0.56], [-0.36, 0.76, 0.60], [-0.18, 0.58, 0.48]], dkCrim, 0.64))
  addMirror(armor, s => xf(extrudePoly(mirrorPoly([[0.15, 0.25], [0.95, 0.08], [1.05, -0.68], [0.22, -0.58]], s), 0.14, 0.04, crim), s * 0.18, -0.42, 0.46, -0.16, s * -0.22, 0))

  // B. Commander Sculpted Helmet (neck column, curved dome, pointed chin guard, glowing visor & golden V-fin!)
  armor.push(xf(cylPart(0.24, 0.30, 0.42, 10, frame), 0, 1.56, 0.04))
  armor.push(xf(spherePart(0.46, 12, 10, crim), 0, 1.98, 0.08, 0, 0, 0, 0.94, 0.96, 1.12))
  armor.push(xf(extrudePoly([[-0.24, 0.12], [0.24, 0.12], [0.12, -0.26], [-0.12, -0.26]], 0.32, 0.04, lt), 0, 1.76, 0.42, -0.18, 0, 0))
  glow.push(xf(extrudePoly([[-0.36, -0.07], [0.36, -0.07], [0.28, 0.09], [-0.28, 0.09]], 0.16, 0.02, gold), 0, 1.96, 0.48))
  addMirror(armor, s => xf(extrudePoly(mirrorPoly([[0, 0], [0.82, 0.38], [0.92, 0.50], [0.10, 0.18]], s), 0.07, 0.02, gold), s * 0.06, 2.22, 0.46, -0.18, 0, 0))

  // C-F are split into articulated groups (arms / legs) so the foe can walk,
  // aim, recoil and swing a blade. Each group is rebuilt around its own pivot.
  const armL = { a: [], g: [] }, armR = { a: [], g: [] }, legL = { a: [] }, legR = { a: [] }
  const side = (s) => (s > 0 ? { arm: armR, leg: legR } : { arm: armL, leg: legL })
  addMirror(armor, s => xf(spherePart(0.36, 10, 8, frame), s * 1.28, 1.12, 0.04))
  for (const s of [1, -1]) {
    const A = side(s).arm.a
    A.push(xf(loftY([[-0.35, 0.52, 0.62], [0.15, 0.72, 0.74], [0.58, 0.48, 0.52]], crim), s * 1.62, 1.24, 0.04, 0, 0, s * -0.32))
    A.push(xf(extrudePoly(mirrorPoly([[0.05, 0.18], [0.85, 0.52], [0.96, 0.34], [0.18, -0.08]], s), 0.96, 0.05, lt), s * 1.56, 1.44, 0.04, 0, 0, s * -0.14))
    A.push(xf(lathePart([[0.22, -0.52], [0.29, -0.1], [0.27, 0.42]], 10, lt), s * 1.66, 0.55, 0.15, 0.25, 0, s * 0.08))
    A.push(xf(spherePart(0.24, 8, 8, frame), s * 1.70, 0.05, 0.32))
    A.push(xf(loftY([[-0.56, 0.24, 0.28], [0.05, 0.34, 0.38], [0.48, 0.26, 0.30]], dkCrim), s * 1.72, -0.08, 0.72, 1.05, 0, 0))
    // gauntlet fist
    A.push(xf(spherePart(0.27, 8, 8, frame), s * 1.72, -0.18, 1.08, 0, 0, 0, 1, 0.9, 1.1))
  }

  // D. Left-arm assault beam rifle: stock, receiver, vented handguard, shrouded barrel,
  // muzzle brake, scope, magazine, grip and underslung launcher (local to the hand).
  const rc = (w, h, cy = 0) => [[-w, h + cy], [w, h + cy], [w, -h + cy], [-w, -h + cy]]
  const hx = r => [[-r * 0.6, r], [r * 0.6, r], [r, 0], [r * 0.6, -r], [-r * 0.6, -r], [-r, 0]]
  const GL = armL.a, GG = armL.g
  const gx = -1.74, gy = -0.10, gz = 1.05
  const G = g => xf(g, gx, gy, gz)
  GL.push(G(loftHull([{ z: -1.5, pts: rc(0.10, 0.20) }, { z: -0.9, pts: rc(0.14, 0.26) }], frame, 0.62)))
  GL.push(G(loftHull([{ z: -0.9, pts: rc(0.17, 0.25) }, { z: 0.1, pts: rc(0.21, 0.28) }, { z: 1.05, pts: rc(0.18, 0.24) }], gun, 0.6)))
  GL.push(G(loftHull([{ z: -0.55, pts: rc(0.13, 0.04, 0.30) }, { z: 0.9, pts: rc(0.16, 0.05, 0.30) }], crim, 0.7)))
  GL.push(G(loftHull([{ z: 1.05, pts: hx(0.24) }, { z: 1.7, pts: hx(0.27) }, { z: 2.25, pts: hx(0.22) }], frame, 0.6)))
  GL.push(G(xf(extrudePoly([[-0.08, 0.12], [0.08, 0.12], [0.08, -0.12], [-0.08, -0.12]], 0.56, 0.02, dkCrim), 0.27, 0.0, 1.7)))
  GL.push(G(xf(extrudePoly([[-0.08, 0.12], [0.08, 0.12], [0.08, -0.12], [-0.08, -0.12]], 0.56, 0.02, dkCrim), -0.27, 0.0, 1.7)))
  GL.push(G(xf(cylPart(0.075, 0.075, 1.8, 10, lt), 0, 0, 3.1, PI / 2, 0, 0)))
  for (const rz of [2.55, 3.05, 3.55]) GL.push(G(xf(cylPart(0.13, 0.13, 0.14, 10, frame), 0, 0, rz, PI / 2, 0, 0)))
  GL.push(G(xf(cylPart(0.16, 0.13, 0.52, 10, gun), 0, 0, 4.0, PI / 2, 0, 0)))
  GL.push(G(xf(cylPart(0.19, 0.19, 0.06, 10, gold), 0, 0, 3.78, PI / 2, 0, 0)))
  GL.push(G(loftHull([{ z: 0.0, pts: rc(0.04, 0.05, 0.38) }, { z: 2.4, pts: rc(0.05, 0.04, 0.34) }], gun, 0.7)))
  GL.push(G(xf(cylPart(0.11, 0.11, 0.95, 10, gun), 0, 0.50, 0.65, PI / 2, 0, 0)))
  GL.push(G(xf(cylPart(0.15, 0.11, 0.18, 10, frame), 0, 0.50, 1.2, PI / 2, 0, 0)))
  GL.push(G(xf(cylPart(0.05, 0.05, 0.28, 6, gun), 0, 0.37, 0.3)))
  GL.push(G(xf(cylPart(0.05, 0.05, 0.28, 6, gun), 0, 0.37, 0.95)))
  GL.push(G(xf(loftY([[-0.62, 0.10, 0.20], [-0.05, 0.12, 0.23], [0.0, 0.12, 0.23]], dkCrim), 0, -0.46, 0.45, 0.22, 0, 0)))
  GL.push(G(xf(loftY([[-0.50, 0.07, 0.09], [0.0, 0.09, 0.12]], frame), 0, -0.38, -0.55, -0.35, 0, 0)))
  GL.push(G(xf(cylPart(0.10, 0.10, 1.15, 8, gun), 0, -0.30, 1.85, PI / 2, 0, 0)))
  GL.push(G(xf(cylPart(0.13, 0.10, 0.12, 8, crim), 0, -0.30, 2.48, PI / 2, 0, 0)))
  GG.push(G(xf(cylPart(0.07, 0.07, 0.03, 8, redG), 0, 0.50, 1.30, PI / 2, 0, 0)))
  GG.push(G(xf(cylPart(0.035, 0.035, 1.9, 6, cyan), 0.215, 0.05, 1.9, PI / 2, 0, 0)))
  GG.push(G(xf(cylPart(0.035, 0.035, 1.9, 6, cyan), -0.215, 0.05, 1.9, PI / 2, 0, 0)))
  GG.push(G(xf(cylPart(0.07, 0.07, 0.04, 8, cyan), 0, 0, 4.27, PI / 2, 0, 0)))
  GG.push(G(loftHull([{ z: -0.2, pts: rc(0.215, 0.03, 0.04) }, { z: 0.8, pts: rc(0.225, 0.03, 0.04) }], gold, 0.9)))

  // E. Right arm: faceted Aegis kite shield (mounted outboard on forearm) + hilt + beam saber
  const RA = armR.a
  RA.push(xf(extrudePoly([[-0.76, 1.28], [0.76, 1.28], [0.88, 0.15], [0, -1.42], [-0.88, 0.15]], 0.20, 0.07, lt), 2.34, 0.06, 0.72, 0.12, 0.92, 0))
  RA.push(xf(extrudePoly([[-0.50, 0.88], [0.50, 0.88], [0.58, 0.10], [0, -0.96], [-0.58, 0.10]], 0.26, 0.04, crim), 2.37, 0.06, 0.72, 0.12, 0.92, 0))
  RA.push(xf(cylPart(0.09, 0.09, 0.78, 8, gun), 1.72, -0.18, 1.12, PI / 2, 0, 0))
  RA.push(xf(cylPart(0.15, 0.15, 0.10, 8, gold), 1.72, -0.18, 1.50, PI / 2, 0, 0))
  armor.push(xf(loftY([[-0.42, 0.56, 0.68], [0.46, 0.48, 0.62]], frame), 1.48, 2.16, -0.28))
  glow.push(xf(extrudePoly([[-0.40, -0.28], [0.40, -0.28], [0.36, 0.32], [-0.36, 0.32]], 0.12, 0.02, redG), 1.48, 2.16, 0.42))
  // Sleek beam saber: bright white-hot core inside translucent crimson plasma aura!
  const bx = 1.72, by = -0.18, bz = 1.52
  const bladeGeo = loftHull([
    { z: 0.0, pts: rc(0.045, 0.11) }, { z: 3.4, pts: rc(0.055, 0.16) }, { z: 5.5, pts: rc(0.015, 0.03) },
  ], 0xffffff, 1.0)
  const bladeCore = loftHull([
    { z: 0.0, pts: rc(0.095, 0.22) }, { z: 3.4, pts: rc(0.115, 0.32) }, { z: 5.8, pts: rc(0.02, 0.04) },
  ], 0xff2a46, 1.0)

  // F. Legs: hip balls stay on the pelvis; thigh, knee, shin and boot swing as one group.
  addMirror(armor, s => xf(spherePart(0.32, 8, 8, frame), s * 0.62, -0.68, 0.02))
  for (const s of [1, -1]) {
    const Lg = side(s).leg.a
    Lg.push(xf(loftY([[-0.78, 0.30, 0.34], [0.0, 0.42, 0.48], [0.64, 0.36, 0.40]], lt), s * 0.68, -1.32, 0.14, -0.24, 0, s * 0.06))
    Lg.push(xf(spherePart(0.28, 8, 8, frame), s * 0.72, -1.96, 0.34))
    Lg.push(xf(extrudePoly([[-0.22, -0.28], [0.22, -0.28], [0, 0.68]], 0.34, 0.05, crim), s * 0.72, -1.88, 0.66, 0.22, 0, 0))
    Lg.push(xf(loftY([[-0.88, 0.34, 0.42], [-0.22, 0.50, 0.60], [0.58, 0.36, 0.44]], frame), s * 0.76, -2.65, -0.06, 0.24, 0, 0))
    Lg.push(xf(loftHull([
      { z: -0.45, pts: [[-0.28, 0.28], [0.28, 0.28], [0.36, -0.18], [-0.36, -0.18]] },
      { z: 0.45,  pts: [[-0.32, 0.22], [0.32, 0.22], [0.42, -0.20], [-0.42, -0.20]] },
      { z: 1.05,  pts: [[-0.14, 0.08], [0.14, 0.08], [0.24, -0.18], [-0.24, -0.18]] },
    ], crim, 0.64), s * 0.78, -3.45, 0.18))
  }

  // G. Sculpted Vernier Backpack + Twin Swept Gundam Wing Binders!
  armor.push(xf(loftY([[-0.65, 0.72, 0.42], [0.05, 0.84, 0.48], [0.72, 0.58, 0.36]], gun), 0, 0.82, -0.92))
  addMirror(armor, s => xf(lathePart([[0.18, -0.35], [0.32, 0.05], [0.26, 0.35]], 10, frame), s * 0.45, 0.76, -1.35, PI / 2, 0, 0))
  addMirror(armor, s => xf(extrudePoly(mirrorPoly([[0, 0], [2.65, 1.48], [3.05, 1.02], [0.72, -0.58], [-0.18, -0.35]], s), 0.16, 0.04, crim), s * 0.62, 1.18, -1.12, -0.22, s * -0.46, 0))

  const shift = (list, p) => mergeGeometries(list.map(gm => gm.translate(-p[0], -p[1], -p[2])), false)
  const part = (name, pivot, A, Gl) => ({ name, pivot, armor: shift(A, pivot), glow: Gl && Gl.length ? shift(Gl, pivot) : null })
  const pArm = sd => [sd * 1.28, 1.12, 0.04], pLeg = sd => [sd * 0.66, -0.70, 0.05]
  const parts = [
    part('armL', pArm(-1), armL.a, armL.g), part('armR', pArm(1), armR.a, armR.g),
    part('legL', pLeg(-1), legL.a), part('legR', pLeg(1), legR.a),
  ]
  const bp = pArm(1), mp = pArm(-1)
  const blade = { pivot: [bx - bp[0], by - bp[1], bz - bp[2]], armor: bladeGeo, glow: bladeCore }
  const muzzleOffset = [gx - mp[0], gy - mp[1], gz + 4.30 - mp[2]]
  return { armor: mergeGeometries(armor, false), glow: mergeGeometries(glow, false), parts, blade, muzzleOffset }
}

// ============================================================================
// 5. RONIN STRIKER ("影刃近卫机" — berserker)
// Lean aerodynamic samurai assassin mecha: lofted tapered chest & articulated
// limb armor, kabuto crescent crest, swept dorsal wing-blades & curved katanas!
// ============================================================================
function buildBerserker() {
  const armor = [], glow = []
  const obs = 0x1a172e, vio = 0x6f2ed8, lt = 0xcfd6ec, gold = 0xffcf33, pinkG = 0xff2068

  const loftY = (sec, hex, aoMin = 0.64) => xf(loftHull(sec.map(([y, rx, rz]) => ({
    z: y,
    pts: [[-rx * 0.65, rz], [rx * 0.65, rz], [rx, 0], [rx * 0.65, -rz], [-rx * 0.65, -rz], [-rx, 0]],
  })), hex, aoMin), 0, 0, 0, -PI / 2, 0, 0)

  // Lean sculpted samurai chest carapace + narrow wasp waist + kabuto helmet
  armor.push(loftY([[0.05, 0.48, 0.38], [0.48, 0.76, 0.56], [0.95, 0.84, 0.58], [1.14, 0.58, 0.42]], vio, 0.62))
  armor.push(xf(lathePart([[0.32, -0.42], [0.26, -0.10], [0.42, 0.25]], 10, obs), 0, -0.12, 0))
  armor.push(xf(spherePart(0.36, 12, 10, obs), 0, 1.38, 0.06, 0, 0, 0, 0.94, 0.92, 1.12))
  armor.push(xf(extrudePoly([[-0.18, 0.08], [0.18, 0.08], [0.09, -0.18], [-0.09, -0.18]], 0.24, 0.03, lt), 0, 1.20, 0.34, -0.15, 0, 0))
  glow.push(xf(extrudePoly([[-0.29, -0.06], [0.29, -0.06], [0.22, 0.08], [-0.22, 0.08]], 0.14, 0.02, pinkG), 0, 1.36, 0.38))
  // Swept golden samurai kabuto crescent horns
  addMirror(armor, s => xf(extrudePoly(mirrorPoly([[0, 0], [0.76, 0.46], [0.86, 0.62], [0.18, 0.20]], s), 0.06, 0.02, gold), s * 0.05, 1.56, 0.35, -0.22, 0, 0))
  // Swept razor shoulder fins + aerodynamic dorsal wing-blades
  addMirror(armor, s => xf(spherePart(0.24, 8, 8, obs), s * 0.92, 0.78, 0.04))
  addMirror(armor, s => xf(extrudePoly(mirrorPoly([[0, 0], [0.78, 0.38], [0.88, 0.22], [0.18, -0.22]], s), 0.58, 0.04, vio), s * 0.85, 0.86, 0.04, 0, 0, s * -0.10))
  addMirror(armor, s => xf(extrudePoly(mirrorPoly([[0, 0], [2.15, 0.95], [2.48, 0.52], [0.58, -0.38]], s), 0.12, 0.03, vio), s * 0.52, 0.78, -0.52, -0.18, s * -0.44, 0))
  // Articulated sculpted assassin thighs & tapered greaves
  addMirror(armor, s => xf(loftY([[-0.56, 0.22, 0.24], [0.05, 0.30, 0.34], [0.52, 0.26, 0.28]], obs), s * 0.44, -0.82, 0.08, -0.28, 0, 0))
  addMirror(armor, s => xf(spherePart(0.20, 8, 8, vio), s * 0.46, -1.32, 0.24))
  addMirror(armor, s => xf(loftY([[-0.65, 0.16, 0.22], [0.0, 0.28, 0.34], [0.48, 0.22, 0.26]], lt), s * 0.48, -1.88, -0.06, 0.24, 0, 0))
  // Sculpted forearm gauntlets + long curved plasma katana scythes!
  addMirror(armor, s => xf(lathePart([[0.16, -0.42], [0.22, 0.0], [0.20, 0.38]], 8, obs), s * 1.05, 0.42, 0.16, 0.38, 0, 0))
  addMirror(armor, s => xf(loftY([[-0.48, 0.18, 0.22], [0.08, 0.24, 0.28], [0.46, 0.20, 0.24]], obs), s * 1.08, 0.16, 0.62, 1.38, 0, 0))
  addMirror(glow, s => xf(extrudePoly([[0, -0.16], [3.45, 0.18], [3.95, 0.34], [2.55, -0.14], [0, -0.34]], 0.09, 0.02, pinkG), s * 1.12, 0.16, 0.92, 0, -PI / 2, 0))

  return { armor: mergeGeometries(armor, false), glow: mergeGeometries(glow, false) }
}

// ============================================================================
// 6. CRIMSON ACE STEALTH FIGHTER ("红莲截击机" — interceptor)
// True Macross/F-22 forward-swept stealth jet: lofted needle fuselage,
// teardrop bubble canopy, razor beveled delta wings + canards, V-tail & twin nozzles!
// ============================================================================
function buildInterceptor() {
  const armor = [], glow = []
  const crim = 0xd41c38, dk = 0x1e2536, lt = 0xe8edf5, amber = 0xffcf33

  const fRing = (z, w, h) => ({ z, pts: [[-w * 0.55, h], [w * 0.55, h], [w, 0], [w * 0.6, -h * 0.72], [-w * 0.6, -h * 0.72], [-w, 0]] })
  armor.push(loftHull([
    fRing(-1.95, 0.62, 0.36),
    fRing(-0.40, 0.76, 0.44),
    fRing( 1.25, 0.56, 0.36),
    fRing( 2.65, 0.26, 0.20),
    fRing( 3.65, 0.04, 0.04),
  ], crim, 0.64))
  // Sculpted teardrop bubble canopy
  glow.push(xf(spherePart(0.36, 10, 8, amber), 0, 0.34, 0.88, 0.12, 0, 0, 0.72, 0.54, 2.25))
  // Beveled razor swept delta main wings + forward canards + canted V-tail fins
  addMirror(armor, s => wing([[0, 0.55], [2.55, -0.95], [2.65, -1.45], [0.45, -1.35], [-0.1, -0.45]], 0.10, 0.02, crim, s, s * 0.48, 0.0, -0.25, -0.06))
  addMirror(armor, s => wing([[0, 0.25], [0.95, -0.25], [0.85, -0.52], [-0.05, -0.22]], 0.08, 0.015, lt, s, s * 0.45, 0.06, 1.45, 0.08))
  addMirror(armor, s => xf(xf(extrudePoly([[-0.45, 0], [0.65, 0], [1.15, 0.96], [0.42, 0.96]], 0.09, 0.02, dk), 0, 0, 0, 0, PI / 2, 0), s * 0.72, 0.22, -1.42, 0, 0, s * -0.34))
  // Twin lathe vector-thrust afterburner nozzles
  const nozPts = [[0.22, -0.55], [0.34, -0.1], [0.32, 0.45]]
  addMirror(armor, s => xf(lathePart(nozPts, 10, dk), s * 0.38, -0.02, -2.05, PI / 2, 0, 0))
  addMirror(glow, s => xf(cylPart(0.05, 0.05, 1.45, 6, amber), s * 1.48, 0.05, -0.45, PI / 2, s * -0.38, 0))

  return { armor: mergeGeometries(armor, false), glow: mergeGeometries(glow, false) }
}

// ============================================================================
// 7. THUNDER MINELAYER HEAVY BOMBER ("雷霆布雷舰" — bomber)
// Stealth chevron flying-wing heavy bomber seamlessly blended into twin
// lofted armored engine booms + glowing ventral circular mine bays!
// ============================================================================
function buildBomber() {
  const armor = [], glow = []
  const dk = 0x222c3e, mid = 0x3f4f68, amber = 0xd98a1c, goldG = 0xffae24, redG = 0xff3b54

  // Wide beveled chevron stealth flying-wing body
  armor.push(xf(extrudePoly([[0, 2.35], [3.65, -0.65], [3.45, -1.75], [1.25, -1.05], [0, -1.65], [-1.25, -1.05], [-3.45, -1.75], [-3.65, -0.65]], 0.72, 0.14, dk), 0, 0.15, 0, PI / 2, 0, 0))
  armor.push(xf(extrudePoly([[0, 1.65], [1.75, -0.25], [1.25, -0.95], [0, -0.65], [-1.25, -0.95], [-1.75, -0.25]], 0.46, 0.09, amber), 0, 0.56, 0.15, PI / 2, 0, 0))
  // Twin lofted armored turbine booms
  const bRing = (z, r) => ({ z, pts: [[-r * 0.7, r], [r * 0.7, r], [r, 0], [r * 0.7, -r], [-r * 0.7, -r], [-r, 0]] })
  addMirror(armor, s => xf(loftHull([
    bRing(-2.7, 0.42), bRing(-1.6, 0.65), bRing(0.8, 0.68), bRing(2.1, 0.36), bRing(2.6, 0.10),
  ], mid, 0.62), s * 2.48, 0.02, -0.35))
  // Recessed stealth canopy visor, twin canted V-tail stealth fins & circular ventral mine bays!
  glow.push(xf(spherePart(0.72, 10, 8, redG), 0, 0.52, 1.38, 0.25, 0, 0, 1.15, 0.36, 0.92))
  addMirror(armor, s => xf(xf(extrudePoly([[-0.55, 0], [0.75, 0], [1.28, 1.15], [0.42, 1.15]], 0.12, 0.03, mid), 0, 0, 0, 0, PI / 2, 0), s * 2.48, 0.52, -1.42, 0, 0, s * -0.42))
  addMirror(glow, s => xf(torusPart(0.56, 0.11, 6, 14, goldG), s * 0.92, -0.34, 0.05, PI / 2, 0, 0))

  return { armor: mergeGeometries(armor, false), glow: mergeGeometries(glow, false) }
}

// ============================================================================
// 8. AEGIS WEAVER TACTICAL SUPPORT DRONE ("光幕支援机")
// Sculpted ceramic-white teardrop core with gilded collars, 3 curved crescent
// wing-petals & glowing cyan harmonic energy halo!
// ============================================================================
function buildAegisWeaver() {
  const armor = [], glow = []
  const cer = 0xeaf0f8, dk = 0x26344a, gold = 0xf0b830, cyan = 0x42f8ff

  // Smooth revolved teardrop armored core + gold collars
  const corePts = [[0.06, -1.65], [0.58, -1.15], [0.95, -0.25], [0.98, 0.45], [0.66, 1.15], [0.12, 1.65]]
  armor.push(xf(lathePart(corePts, 14, cer), 0, 0, 0, PI / 2, 0, 0))
  armor.push(xf(torusPart(0.98, 0.11, 8, 18, gold), 0, 0, 0.25))
  armor.push(xf(torusPart(0.86, 0.09, 8, 16, dk), 0, 0, -0.55))
  // 3 symmetrical curved crescent wing-petals surrounding the core!
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * PI * 2 + PI / 6
    const petal = xf(extrudePoly([[0.95, -0.22], [2.45, 0.42], [2.85, 0.05], [1.95, -0.45], [1.05, -0.42]], 0.22, 0.05, k === 0 ? gold : cer), 0, 0, 0, 0, 0, a)
    armor.push(petal)
    glow.push(xf(cylPart(0.08, 0.08, 1.35, 6, cyan), cos(a) * 1.95, sin(a) * 1.95, 0.25, PI / 2, 0, a))
  }
  // Outer cyan harmonic gyro-ring + forward lens emitter
  glow.push(xf(torusPart(2.25, 0.10, 8, 28, cyan), 0, 0, -0.15))
  glow.push(xf(spherePart(0.46, 10, 8, cyan), 0, 0, 1.55))

  return { armor: mergeGeometries(armor, false), glow: mergeGeometries(glow, false) }
}

// 9. SKY DREADNOUGHT — Colossal Twin-Hull Catamaran Aerial Fortress!
function buildDreadnought() {
  const armor = [], glow = []
  const hullDark = 0x1a2030, hullMid = 0x2d374c, plate = 0x45526c, crimson = 0xc82442, gold = 0xf4b932, cyan = 0x46f0ff
  const boxP = (w, h, d, hex) => prep(new T.BoxGeometry(w, h, d), hex)
  const cylP = (rt, rb, h, seg, hex) => prep(new T.CylinderGeometry(rt, rb, h, seg), hex)

  // Twin massive forward-tapered catamaran rail-hulls
  for (const s of [-1, 1]) {
    armor.push(xf(boxP(2.1, 1.35, 10.6, hullDark), s * 2.85, -0.15, 0))
    armor.push(xf(boxP(1.7, 0.72, 9.2, hullMid), s * 2.85, 0.65, -0.35))
    armor.push(xf(boxP(1.35, 0.42, 3.8, plate), s * 2.85, 0.12, 6.2, 0.14, 0, 0))
    armor.push(xf(boxP(0.32, 0.45, 7.6, crimson), s * 3.92, 0.18, 0.2))
    // Broadside heavy twin-barrel sponson turrets
    armor.push(xf(boxP(0.95, 0.62, 1.4, plate), s * 4.25, 0.25, 1.4))
    armor.push(xf(boxP(0.95, 0.62, 1.4, plate), s * 4.25, 0.25, -1.8))
    // Rear twin engine nacelles
    armor.push(xf(cylP(0.68, 0.82, 2.8, 10, hullDark), s * 2.85, 0.15, -5.8, PI / 2, 0, 0))
    glow.push(xf(cylP(0.54, 0.54, 0.25, 10, cyan), s * 2.85, 0.15, -7.25, PI / 2, 0, 0))
    glow.push(xf(boxP(0.22, 0.16, 6.4, gold), s * 2.85, 1.05, 0.4))
  }
  // Central armored cross-bridge & towering tiered citadel superstructure
  armor.push(xf(boxP(5.8, 1.15, 5.4, hullMid), 0, 0.25, -0.4))
  armor.push(xf(boxP(3.4, 1.15, 4.2, plate), 0, 1.25, -1.0))
  armor.push(xf(boxP(2.1, 0.85, 2.6, hullDark), 0, 2.15, -1.4))
  // Forward bridge visor & dorsal spine glow
  glow.push(xf(boxP(1.9, 0.24, 0.25, crimson), 0, 2.15, -0.05))
  glow.push(xf(boxP(0.45, 0.18, 4.6, cyan), 0, 0.92, 1.8))
  // Ventral heavy plasma bay ring
  armor.push(xf(cylP(1.45, 1.25, 0.65, 12, hullDark), 0, -0.62, 0.4))
  glow.push(xf(cylP(0.92, 0.92, 0.22, 12, crimson), 0, -0.96, 0.4))

  return { armor: mergeGeometries(armor, false), glow: mergeGeometries(glow, false) }
}

// 10. VALKYRIE ACE — High-Speed Forward-Swept-Wing Rival Ace Mecha!
function buildValkyrieAce() {
  const armor = [], glow = []
  const ivory = 0xeee8dc, crimson = 0xd82048, dark = 0x1e2434, gold = 0xffc83c, cyan = 0x4ef6ff
  const boxP = (w, h, d, hex) => prep(new T.BoxGeometry(w, h, d), hex)
  const coneP = (r, h, seg, hex) => prep(new T.ConeGeometry(r, h, seg), hex)

  // Sleek humanoid ace fuselage + armored chestplate
  armor.push(xf(boxP(1.15, 1.45, 1.10, ivory), 0, 0.2, 0))
  armor.push(xf(boxP(1.32, 0.62, 1.22, crimson), 0, 0.42, 0.08))
  // Head + sweeping gold V-crest antenna + glowing visor
  armor.push(xf(boxP(0.58, 0.52, 0.62, ivory), 0, 1.18, 0.05))
  glow.push(xf(boxP(0.48, 0.16, 0.18, cyan), 0, 1.18, 0.36))
  for (const s of [-1, 1]) {
    armor.push(xf(boxP(0.08, 0.65, 0.12, gold), s * 0.26, 1.48, 0.22, 0.25, 0, s * -0.58))
    // Forward-swept razor ace wings + dorsal vernier wing-binders
    armor.push(xf(boxP(2.45, 0.14, 0.92, crimson), s * 1.65, 0.48, -0.25, 0.08, s * 0.42, s * 0.18))
    armor.push(xf(boxP(1.65, 0.12, 0.56, ivory), s * 1.15, 0.85, -0.55, 0.12, s * -0.28, s * 0.48))
    glow.push(xf(boxP(1.95, 0.06, 0.14, cyan), s * 1.55, 0.52, -0.15, 0.08, s * 0.42, s * 0.18))
    // Twin forearm rail-lances & high-mobility legs
    armor.push(xf(boxP(0.38, 0.95, 0.42, dark), s * 0.92, -0.05, 0.35, 0.45, 0, 0))
    armor.push(xf(coneP(0.16, 1.45, 6, ivory), s * 0.95, -0.15, 1.25, PI / 2, 0, 0))
    glow.push(xf(boxP(0.10, 0.10, 1.05, crimson), s * 0.95, -0.12, 1.15))
    armor.push(xf(boxP(0.42, 1.35, 0.48, dark), s * 0.42, -1.05, -0.12, -0.22, 0, s * 0.08))
    glow.push(xf(coneP(0.22, 0.55, 8, cyan), s * 0.58, 0.15, -0.95, -PI / 2, 0, 0))
  }
  return { armor: mergeGeometries(armor, false), glow: mergeGeometries(glow, false) }
}

const BUILDERS = {
  cruiser: buildCruiser,
  artillery_barge: buildArtilleryBarge,
  gunship: buildGunship,
  vanguard: buildVanguard,
  berserker: buildBerserker,
  interceptor: buildInterceptor,
  bomber: buildBomber,
  aegis_weaver: buildAegisWeaver,
  dreadnought: buildDreadnought,
  valkyrie_ace: buildValkyrieAce,
}

const _cache = {}
const _glowMat = new T.MeshBasicMaterial({ vertexColors: true })
const _auraMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.58, blending: T.AdditiveBlending, depthWrite: false })

export function hasSculptedFoe(kind) {
  return !!BUILDERS[kind]
}

export function attachSculptedFoe(parent, kind, armorMat) {
  if (!_cache[kind]) _cache[kind] = BUILDERS[kind]()
  const { armor, glow, parts, blade, muzzleOffset } = _cache[kind]
  const hullMesh = new T.Mesh(armor, armorMat)
  hullMesh.layers.set(1)
  parent.add(hullMesh)
  if (parts) {
    const rig = {}
    for (const pt of parts) {
      const g = new T.Group(); g.position.set(...pt.pivot); g.userData.base = g.position.clone()
      const m = new T.Mesh(pt.armor, armorMat); m.layers.set(1); g.add(m)
      if (pt.glow) { const gm = new T.Mesh(pt.glow, _glowMat); gm.layers.set(1); g.add(gm) }
      parent.add(g); rig[pt.name] = g
    }
    if (blade) {
      const bm = new T.Group(); bm.position.set(...blade.pivot); bm.visible = false
      const a1 = new T.Mesh(blade.armor, _glowMat); a1.layers.set(1); bm.add(a1)
      const a2 = new T.Mesh(blade.glow, _auraMat); a2.layers.set(1); bm.add(a2)
      rig.armR.add(bm); rig.blade = bm
    }
    if (muzzleOffset) {
      const mz = new T.Object3D(); mz.position.set(...muzzleOffset)
      rig.armL.add(mz); rig.muzzle = mz
    }
    parent.userData.rig = rig
  }
  if (glow) {
    const glowMesh = new T.Mesh(glow, _glowMat)
    glowMesh.layers.set(1)
    parent.add(glowMesh)
  }
  return hullMesh
}
