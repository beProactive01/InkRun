// High-detail hard-surface prop generator & 24-ray BVH Ambient Occlusion baker.
// Generates props.bin + props.json matching saber.bin's quantized AO vertex format.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { MeshBVH } from 'three-mesh-bvh'
import fs from 'node:fs'

const { sin, cos, PI, sqrt, abs, pow, sign, max, min } = Math
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)

// Palette aligned with ink.js STYLE==5 comic clearcoat shader
const R = 0xd01c32 // hero crimson accent
const D = 0xa8182c // deep crimson
const B = 0x181c2c // dark ink chassis
const A = 0x3b4258 // gunmetal armor
const S = 0x8a9bb0 // brushed steel
const W = 0xf5ecd8 // warm highlight
const Y = 0xffb524 // wasp gold-amber
const G = 0xd47d14 // deep ochre-gold
const C = 0x50ffff // glowing cyan core (self-lit in STYLE==5)
const E = 0xff1838 // glowing crimson optics (self-lit in STYLE==5)
const H = 0x0d111d // deep recess / seam

const SCALE = 6000 // int16 quantization: +/-5.46m at 0.167mm precision
const parts = {}
let current = null

function use(name) {
  current = name
  parts[name] = []
}

function addGeo(geo, col) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone()
  g.computeVertexNormals()
  parts[current].push({ g, col })
}

function box(col, [x, y, z], [w, h, d], bev = 0, [rx, ry, rz] = [0, 0, 0], segs = 1) {
  const g = bev > 0
    ? new RoundedBoxGeometry(w, h, d, segs, min(bev, min(w, h, d) * 0.45))
    : new T.BoxGeometry(w, h, d)
  if (rx || ry || rz) g.rotateX(rx), g.rotateY(ry), g.rotateZ(rz)
  g.translate(x, y, z)
  addGeo(g, col)
}

function tube(col, p, q, r1, r2 = r1, n = 16) {
  const a = V(...p), b = V(...q), dir = b.clone().sub(a)
  const len = dir.length()
  if (len < 1e-5) return
  const g = new T.CylinderGeometry(r2, r1, len, n)
  const quat = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize())
  const mat = new T.Matrix4().compose(a.clone().lerp(b, 0.5), quat, V(1, 1, 1))
  g.applyMatrix4(mat)
  addGeo(g, col)
}

function bolt(p, normalDir, r = 0.032) {
  const a = V(...p), n = V(...normalDir).normalize()
  tube(H, a.toArray(), a.clone().addScaledVector(n, r * 0.65).toArray(), r, r * 0.92, 8)
  tube(S, a.clone().addScaledVector(n, r * 0.55).toArray(), a.clone().addScaledVector(n, r * 1.05).toArray(), r * 0.56, r * 0.56, 6)
}

function loftFromRings(col, rings) {
  const n = rings[0].length
  const pos = []
  const pushTri = (a, b, c) => pos.push(...a, ...b, ...c)
  // Start cap
  const c0 = [0, 0, 0]
  for (const p of rings[0]) { c0[0] += p[0] / n; c0[1] += p[1] / n; c0[2] += p[2] / n }
  for (let k = 0; k < n; k++) pushTri(c0, rings[0][(k + 1) % n], rings[0][k])
  // Side strips
  for (let j = 0; j < rings.length - 1; j++) {
    for (let k = 0; k < n; k++) {
      const l = (k + 1) % n
      pushTri(rings[j][k], rings[j][l], rings[j + 1][l])
      pushTri(rings[j][k], rings[j + 1][l], rings[j + 1][k])
    }
  }
  // End cap
  const last = rings[rings.length - 1]
  const c1 = [0, 0, 0]
  for (const p of last) { c1[0] += p[0] / n; c1[1] += p[1] / n; c1[2] += p[2] / n }
  for (let k = 0; k < n; k++) pushTri(c1, last[k], last[(k + 1) % n])

  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  // Smooth normals along the lofted body while keeping cap creases crisp
  const gSmooth = new T.BufferGeometry()
  const smoothVerts = []
  const idx = []
  for (const ring of rings) for (const p of ring) smoothVerts.push(...p)
  for (let j = 0; j < rings.length - 1; j++) {
    for (let k = 0; k < n; k++) {
      const l = (k + 1) % n
      const a = j * n + k, b = j * n + l, c = (j + 1) * n + l, d = (j + 1) * n + k
      idx.push(a, b, c, a, c, d)
    }
  }
  gSmooth.setAttribute('position', new T.Float32BufferAttribute(smoothVerts, 3))
  gSmooth.setIndex(idx)
  gSmooth.computeVertexNormals()
  // Caps (flat normals)
  const capPos = []
  for (let k = 0; k < n; k++) capPos.push(...c0, ...rings[0][(k + 1) % n], ...rings[0][k])
  for (let k = 0; k < n; k++) capPos.push(...c1, ...last[k], ...last[(k + 1) % n])
  const gCaps = new T.BufferGeometry()
  gCaps.setAttribute('position', new T.Float32BufferAttribute(capPos, 3))
  gCaps.computeVertexNormals()
  addGeo(gSmooth.toNonIndexed(), col)
  addGeo(gCaps, col)
}

function spow(x, ex) { return sign(x) * pow(abs(x), ex) }

function hermiteSample(knots, segs) {
  const ks = knots.map(r => r.length === 6 ? r : [...r, 0])
  const tang = (i, k) => {
    const a = ks[max(0, i - 1)], b = ks[min(ks.length - 1, i + 1)]
    const dh = b[0] - a[0]
    return abs(dh) > 1e-6 ? (b[k] - a[k]) / dh : 0
  }
  const rows = []
  for (let i = 0; i < ks.length - 1; i++) {
    const a = ks[i], b = ks[i + 1], h = b[0] - a[0]
    for (let j = 0; j < segs; j++) {
      const u = j / segs
      rows.push(a.map((ak, k) => ak + (b[k] - ak) * u * u * (3 - 2 * u) + h * u * (1 - u) * ((1 - u) * tang(i, k) - u * tang(i + 1, k))))
    }
  }
  rows.push(ks[ks.length - 1])
  return rows
}

function loftZ(col, profile, ex = 0.72, n = 20) {
  const rows = hermiteSample(profile, 2)
  const rings = rows.map(([z, x, y, rx, ry, tilt]) =>
    Array.from({ length: n }, (_, a) => {
      const ang = a * 2 * PI / n
      return [x + rx * spow(cos(ang), ex), y + ry * spow(sin(ang), ex), z + tilt * spow(sin(ang), ex)]
    })
  )
  loftFromRings(col, rings)
}

function loftY(col, profile, ex = 0.78, n = 16) {
  const rows = hermiteSample(profile, 2)
  const rings = rows.map(([y, x, z, rx, rz, slope]) =>
    Array.from({ length: n }, (_, a) => {
      const ang = a * 2 * PI / n
      return [x + rx * spow(cos(ang), ex), y + slope * spow(sin(ang), ex), z + rz * spow(sin(ang), ex)]
    })
  )
  loftFromRings(col, rings)
}

function inlay(col, pts, radius) {
  const P = pts.map(p => V(...p))
  const rings = P.map((o, i) => {
    const t = P[min(i + 1, P.length - 1)].clone().sub(P[max(0, i - 1)]).normalize()
    const ref = abs(t.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0)
    const x = t.clone().cross(ref).normalize()
    const y = t.clone().cross(x)
    return Array.from({ length: 8 }, (_, a) => {
      const ang = a * PI / 4
      return o.clone().addScaledVector(x, radius * cos(ang)).addScaledVector(y, radius * sin(ang)).toArray()
    })
  })
  loftFromRings(col, rings)
}

// ==============================================================================
// 1. HUNTER DRONE (猎蜂 · Wasp Interceptor)
//    Local +Z faces the player. Fits collision.js droneHull capsules cleanly.
// ==============================================================================
use('drone')

// Dark armored belly chassis
loftZ(B, [
  [-1.06, 0, -0.04, 0.34, 0.24],
  [-0.62, 0, -0.10, 0.98, 0.54],
  [ 0.00, 0, -0.06, 1.38, 0.74],
  [ 0.65, 0, -0.04, 1.12, 0.62],
  [ 1.06, 0,  0.02, 0.58, 0.36],
], 0.68, 22)

// Ventral keel & rear exhaust thruster
box(A, [0, -0.72, 0.04], [0.58, 0.24, 1.24], 0.04)
box(H, [0, -0.82, 0.16], [0.34, 0.10, 0.86], 0.015)
tube(S, [0, -0.74, -0.60], [0, -0.64, -1.06], 0.17, 0.11, 14)
tube(C, [0, -0.64, -1.03], [0, -0.63, -1.10], 0.095, 0.065, 14)

// Golden-amber dorsal wasp carapace
loftZ(Y, [
  [-1.02, 0, 0.20, 0.44, 0.22, -0.06],
  [-0.48, 0, 0.36, 1.12, 0.52, -0.05],
  [ 0.05, 0, 0.42, 1.38, 0.64,  0.00],
  [ 0.58, 0, 0.36, 1.18, 0.54,  0.06],
  [ 1.04, 0, 0.24, 0.68, 0.28,  0.08],
], 0.62, 24)

// Stepped rear abdomen armor segment & dark seam band
loftZ(G, [
  [-1.14, 0, 0.10, 0.28, 0.16],
  [-0.82, 0, 0.24, 0.84, 0.40],
  [-0.42, 0, 0.32, 1.18, 0.50],
], 0.65, 20)
loftZ(H, [
  [-0.46, 0, 0.34, 1.21, 0.53],
  [-0.32, 0, 0.37, 1.29, 0.57],
], 0.64, 22)

// Dorsal sensor spine & cooling louvers
box(A, [0, 0.94, -0.06], [0.46, 0.22, 1.32], 0.04, [-0.08, 0, 0])
box(H, [0, 1.04, -0.10], [0.30, 0.08, 1.02], 0.015, [-0.08, 0, 0])
for (let k = 0; k < 5; k++) {
  box(S, [0, 1.03 - k * 0.015, 0.26 - k * 0.19], [0.28, 0.055, 0.08], 0.01, [-0.25, 0, 0])
}

// Predator brow cowl & recessed glowing crimson visor (+Z)
loftZ(B, [
  [0.62, 0, 0.08, 0.94, 0.49],
  [0.92, 0, 0.10, 0.84, 0.44],
  [1.16, 0, 0.13, 0.62, 0.28],
], 0.58, 20)
box(Y, [0, 0.34, 1.06], [0.98, 0.15, 0.38], 0.03, [0.24, 0, 0])
box(H, [0, 0.12, 1.13], [0.92, 0.26, 0.14], 0.02, [0.08, 0, 0])
box(E, [0, 0.12, 1.20], [0.76, 0.14, 0.08], 0.02, [0.06, 0, 0]) // Self-lit crimson visor
box(H, [0, 0.13, 1.24], [0.11, 0.20, 0.06], 0.01, [0.06, 0, 0])
box(A, [0, -0.14, 1.05], [0.72, 0.18, 0.34], 0.03, [-0.20, 0, 0])

for (const s of [-1, 1]) {
  // Carapace inlays & bolts
  inlay(H, [
    [s * 0.46, 0.92,  0.48],
    [s * 0.72, 0.84,  0.12],
    [s * 0.78, 0.72, -0.35],
    [s * 0.56, 0.55, -0.78],
  ], 0.02)
  bolt([s * 0.62, 0.85, 0.32], [s * 0.35, 0.9, 0.2], 0.038)
  bolt([s * 0.74, 0.76, -0.14], [s * 0.45, 0.88, 0.0], 0.038)
  // Twin swept antennas
  tube(H, [s * 0.28, 0.98, -0.45], [s * 0.46, 1.38, -0.96], 0.032, 0.012, 8)
  // Cheek sensor intakes
  box(H, [s * 0.68, 0.06, 0.88], [0.24, 0.22, 0.28], 0.02, [0, s * 0.35, 0])
  box(S, [s * 0.72, 0.06, 0.92], [0.14, 0.14, 0.06], 0.01, [0, s * 0.35, 0])

  // Swept armored wing pylons
  box(B, [s * 1.48, 0.06, 0.00], [1.16, 0.28, 0.68], 0.035, [0, 0, s * 0.08])
  box(A, [s * 1.44, 0.21, 0.04], [1.02, 0.12, 0.48], 0.025, [0, 0, s * 0.08])
  box(Y, [s * 1.42, 0.28, 0.06], [0.72, 0.07, 0.34], 0.015, [0, 0, s * 0.08])
  tube(S, [s * 0.98, -0.18, 0.12], [s * 1.72, -0.24, 0.08], 0.055, 0.045, 10)
  tube(H, [s * 1.18, 0.06, 0.36], [s * 1.18, 0.06, -0.36], 0.16, 0.16, 14)
  tube(S, [s * 1.18, 0.06, 0.38], [s * 1.18, 0.06, -0.38], 0.09, 0.09, 12)

  // Twin vectored thruster nacelles
  const tilt = -s * 0.36
  const nx = s * 1.99, ny = 0.14
  box(Y, [nx, ny, 0.00], [0.64, 1.68, 1.12], 0.08, [0, 0, tilt])
  box(G, [nx + s * 0.08, ny - 0.18, -0.04], [0.56, 1.24, 0.96], 0.05, [0, 0, tilt])
  box(B, [nx - s * 0.14, ny, 0.00], [0.38, 1.56, 0.88], 0.04, [0, 0, tilt])
  const ux = sin(tilt), uy = cos(tilt)
  const topX = nx - ux * 0.82, topY = ny + uy * 0.82
  const botX = nx + ux * 0.82, botY = ny - uy * 0.82
  box(H, [topX, topY, 0.00], [0.52, 0.22, 0.94], 0.025, [0, 0, tilt])
  box(S, [topX - ux * 0.08, topY + uy * 0.08, 0.00], [0.58, 0.10, 1.02], 0.02, [0, 0, tilt])
  box(H, [botX, botY, 0.00], [0.50, 0.28, 0.84], 0.025, [0, 0, tilt])
  box(S, [botX + ux * 0.12, botY - uy * 0.12, 0.00], [0.44, 0.10, 0.76], 0.02, [0, 0, tilt])
  box(C, [botX + ux * 0.16, botY - uy * 0.16, 0.00], [0.32, 0.06, 0.62], 0.01, [0, 0, tilt])
  box(A, [nx + s * 0.36, ny + 0.10, -0.14], [0.12, 1.44, 0.72], 0.025, [0, 0, tilt - s * 0.10])
  box(E, [nx + s * 0.40, ny + 0.62, 0.16], [0.08, 0.24, 0.10], 0.012, [0, 0, tilt])

  // Under-slung twin rotary pulse cannons
  const gx = s * 0.86, gy = -0.48
  box(B, [gx, gy + 0.12, 0.26], [0.34, 0.30, 0.66], 0.03)
  tube(A, [gx, gy, 0.12], [gx, gy, 0.82], 0.22, 0.20, 14)
  tube(H, [gx, gy, 0.80], [gx, gy, 0.96], 0.21, 0.18, 14)
  for (let k = 0; k < 3; k++) {
    const ang = k * 2 * PI / 3 + PI / 6
    const bx = gx + 0.085 * cos(ang), by = gy + 0.085 * sin(ang)
    tube(S, [bx, by, 0.84], [bx, by, 1.38], 0.048, 0.042, 10)
  }
  tube(H, [gx, gy, 1.24], [gx, gy, 1.32], 0.16, 0.16, 12)
  tube(E, [gx, gy, 1.36], [gx, gy, 1.41], 0.075, 0.055, 10)
}

// ==============================================================================
// 2. SUPPLY POD (补给舱 · Orbital Resupply Canister)
// ==============================================================================
use('pod')

loftY(C, [
  [-0.56, 0, 0, 0.44, 0.44],
  [-0.42, 0, 0, 0.50, 0.50],
  [ 0.00, 0, 0, 0.52, 0.52],
  [ 0.42, 0, 0, 0.50, 0.50],
  [ 0.56, 0, 0, 0.44, 0.44],
], 0.92, 18)

for (const y of [-0.30, 0.0, 0.30]) {
  tube(H, [0, y - 0.055, 0], [0, y + 0.055, 0], 0.555, 0.555, 16)
  tube(S, [0, y - 0.025, 0], [0, y + 0.025, 0], 0.575, 0.575, 16)
}

for (const s of [-1, 1]) {
  loftY(Y, [
    [s * 0.48, 0, 0, 0.62, 0.62],
    [s * 0.64, 0, 0, 0.68, 0.68],
    [s * 0.78, 0, 0, 0.56, 0.56],
    [s * 0.84, 0, 0, 0.38, 0.38],
  ], 0.72, 16)
  tube(B, [0, s * 0.76, 0], [0, s * 0.89, 0], 0.34, 0.26, 12)
  tube(C, [0, s * 0.87, 0], [0, s * 0.91, 0], 0.16, 0.14, 12)
}

for (let k = 0; k < 4; k++) {
  const a = k * PI / 2 + PI / 4
  const ca = cos(a), sa = sin(a)
  box(B, [ca * 0.58, 0, sa * 0.58], [0.20, 1.34, 0.16], 0.025, [0, -a, 0])
  box(A, [ca * 0.64, 0, sa * 0.64], [0.12, 1.06, 0.10], 0.018, [0, -a, 0])
  for (const s of [-1, 1]) {
    box(G, [ca * 0.63, s * 0.56, sa * 0.63], [0.24, 0.22, 0.22], 0.028, [0, -a, 0])
    bolt([ca * 0.69, s * 0.32, sa * 0.69], [ca, 0, sa], 0.032)
  }
}

// ==============================================================================
// 3. PHASE BLADE HILT (相位光刃剑柄 · Emitter & Guard)
// ==============================================================================
use('hilt')

loftY(H, [
  [-0.56, 0, 0, 0.095, 0.078],
  [-0.22, 0, 0, 0.088, 0.072],
  [ 0.14, 0, 0, 0.084, 0.068],
  [ 0.34, 0, 0, 0.102, 0.082],
], 0.72, 16)

for (let k = 0; k < 5; k++) {
  const y = 0.22 - k * 0.095
  box(A, [0, y, 0], [0.20, 0.042, 0.165], 0.01)
}
box(B, [0, 0.37, 0], [0.22, 0.10, 0.19], 0.02)
box(C, [0, 0.42, 0], [0.12, 0.04, 0.10], 0.008)

box(B, [0, -0.22, 0], [0.34, 0.18, 0.24], 0.03)
box(R, [0, -0.24, 0], [0.38, 0.12, 0.20], 0.022)
for (const s of [-1, 1]) {
  box(A, [s * 0.18, -0.44, 0], [0.09, 0.38, 0.18], 0.018, [0, 0, -s * 0.18])
  box(S, [s * 0.22, -0.50, 0], [0.05, 0.26, 0.12], 0.012, [0, 0, -s * 0.18])
  box(C, [s * 0.13, -0.34, 0], [0.04, 0.18, 0.14], 0.008, [0, 0, -s * 0.12])
}
tube(H, [0, -0.30, 0], [0, -0.58, 0], 0.13, 0.105, 16)
tube(C, [0, -0.55, 0], [0, -0.62, 0], 0.095, 0.08, 16)

// ==============================================================================
// 4. CRYSTAL CLUSTER (晶核矿簇 · Prismatic Plasma Crystal Formation)
// ==============================================================================
use('crystal')

loftY(B, [
  [-0.90, 0, 0, 1.38, 1.38],
  [-0.64, 0, 0, 1.24, 1.24],
  [-0.42, 0, 0, 0.96, 0.96],
], 0.78, 8)
for (let k = 0; k < 4; k++) {
  const a = k * PI / 2 + PI / 4
  const ca = cos(a), sa = sin(a)
  box(A, [ca * 1.02, -0.56, sa * 1.02], [0.42, 0.34, 0.30], 0.03, [0, -a, 0.28])
  box(Y, [ca * 1.16, -0.52, sa * 1.16], [0.18, 0.14, 0.24], 0.02, [0, -a, 0.28])
  bolt([ca * 1.18, -0.68, sa * 1.18], [ca, 0.3, sa], 0.045)
}

function spire(col, [bx, by, bz], [tx, ty, tz], rBase, rMid) {
  const a = V(bx, by, bz), b = V(tx, ty, tz)
  const dir = b.clone().sub(a), len = dir.length()
  const ref = abs(dir.y / len) < 0.9 ? V(0, 1, 0) : V(1, 0, 0)
  const ux = dir.clone().cross(ref).normalize()
  const uz = dir.clone().cross(ux).normalize()
  const n = 6
  const ringAt = (u, rad) => {
    const o = a.clone().lerp(b, u)
    return Array.from({ length: n }, (_, k) => {
      const ang = k * PI / 3
      return o.clone().addScaledVector(ux, rad * cos(ang)).addScaledVector(uz, rad * sin(ang)).toArray()
    })
  }
  loftFromRings(col, [
    ringAt(0.00, rBase),
    ringAt(0.24, rMid),
    ringAt(0.76, rMid * 0.78),
    ringAt(0.95, rMid * 0.22),
    ringAt(1.00, 0.015),
  ])
}
spire(C, [0, -0.58, 0], [0.06, 1.88, -0.04], 0.44, 0.50)
spire(W, [0.42, -0.60, 0.24], [0.96, 1.14, 0.58], 0.28, 0.32)
spire(C, [-0.46, -0.60, 0.28], [-1.05, 1.02, 0.62], 0.30, 0.34)
spire(C, [0.22, -0.62, -0.48], [0.58, 1.26, -1.04], 0.27, 0.31)
spire(W, [-0.36, -0.62, -0.40], [-0.88, 0.88, -0.92], 0.24, 0.28)
spire(C, [0.04, -0.64, 0.52], [0.12, 0.68, 1.16], 0.22, 0.24)

// ==============================================================================
// 5. SIGNAL RELAY CORE (信号中继塔核心 · Orbital Disruptor Beacon)
// ==============================================================================
use('relay')

tube(B, [0, -1.85, 0], [0, 1.85, 0], 0.52, 0.44, 12)
for (const y of [-1.25, -0.65, 0.65, 1.25]) {
  tube(A, [0, y - 0.14, 0], [0, y + 0.14, 0], 0.72, 0.72, 12)
  tube(H, [0, y - 0.04, 0], [0, y + 0.04, 0], 0.78, 0.78, 12)
}
loftY(E, [
  [-0.52, 0, 0, 0.58, 0.58],
  [ 0.00, 0, 0, 0.84, 0.84],
  [ 0.52, 0, 0, 0.58, 0.58],
], 0.85, 16)
tube(S, [0, 1.82, 0], [0, 2.55, 0], 0.18, 0.06, 10)
tube(E, [0, 2.48, 0], [0, 2.64, 0], 0.11, 0.08, 10)
for (let k = 0; k < 4; k++) {
  const a = k * PI / 2
  const ca = cos(a), sa = sin(a)
  box(B, [ca * 1.18, 0, sa * 1.18], [0.68, 2.62, 0.22], 0.04, [0, -a, 0])
  box(Y, [ca * 1.38, 0.62, sa * 1.38], [0.36, 0.78, 0.26], 0.03, [0, -a, 0])
  box(A, [ca * 1.38, -0.58, sa * 1.38], [0.36, 0.92, 0.26], 0.03, [0, -a, 0])
  tube(S, [ca * 0.54, 0.92, sa * 0.54], [ca * 1.05, 1.14, sa * 1.05], 0.09, 0.08, 8)
  tube(S, [ca * 0.54, -0.92, sa * 0.54], [ca * 1.05, -1.14, sa * 1.05], 0.09, 0.08, 8)
  bolt([ca * 1.54, 0.82, sa * 1.54], [ca, 0, sa], 0.042)
  bolt([ca * 1.54, -0.82, sa * 1.54], [ca, 0, sa], 0.042)
}

// ==============================================================================
// 6. AEGIS HEAVY GUNSHIP (神盾重装机 · Twin-Hull Shielded Gunship)
//    Local +Z faces the player. Wide armored catamaran silhouette + shield emitters.
// ==============================================================================
use('heavy')

// Heavy central armored reactor core
loftZ(A, [
  [-1.35, 0,  0.00, 0.72, 0.44],
  [-0.75, 0,  0.06, 1.32, 0.74],
  [ 0.10, 0,  0.10, 1.55, 0.86],
  [ 0.88, 0,  0.04, 1.24, 0.68],
  [ 1.32, 0, -0.02, 0.72, 0.36],
], 0.56, 18)

// Stepped upper citadel carapace (dark navy + crimson command markings)
loftZ(B, [
  [-1.12, 0, 0.48, 0.58, 0.28],
  [-0.30, 0, 0.68, 1.18, 0.48],
  [ 0.55, 0, 0.62, 1.06, 0.42],
  [ 1.08, 0, 0.46, 0.64, 0.24],
], 0.52, 16)
box(R, [0, 0.96, 0.05], [1.12, 0.22, 1.56], 0.04)
box(W, [0, 1.09, 0.22], [0.54, 0.08, 1.12], 0.02)
// Recessed glowing cyan shield generator drum on dorsal spine
tube(H, [0, 0.98, -0.58], [0, 1.26, -0.58], 0.42, 0.38, 14)
tube(C, [0, 1.10, -0.58], [0, 1.30, -0.58], 0.30, 0.26, 14)
tube(S, [0, 1.28, -0.58], [0, 1.38, -0.58], 0.16, 0.12, 12)

// Armored frontal sensor slit & twin mandible chin guards (+Z)
box(H, [0, 0.24, 1.34], [1.14, 0.34, 0.18], 0.02)
box(E, [0, 0.24, 1.42], [0.94, 0.16, 0.08], 0.015)
box(Y, [0, 0.48, 1.22], [1.24, 0.16, 0.42], 0.03, [0.22, 0, 0])
box(A, [0, -0.24, 1.20], [0.92, 0.26, 0.46], 0.04, [-0.16, 0, 0])

// Twin armored outrigger shield sponsons, heavy flak cannons & angled thruster pods
for (const s of [-1, 1]) {
  // Reinforced wing bridge struts
  box(B, [s * 1.52, 0.08, 0.02], [1.24, 0.42, 1.18], 0.05)
  box(Y, [s * 1.50, 0.32, 0.04], [0.92, 0.12, 0.88], 0.02)
  tube(S, [s * 1.02, -0.26, 0.24], [s * 1.92, -0.32, 0.20], 0.08, 0.07, 10)
  tube(S, [s * 1.02, -0.26, -0.24], [s * 1.92, -0.32, -0.20], 0.08, 0.07, 10)

  // Massive outer armored shield-wing sponsons
  box(B, [s * 2.38, 0.10, 0.12], [0.76, 1.12, 2.28], 0.07, [0, 0, -s * 0.16])
  box(A, [s * 2.52, 0.16, 0.18], [0.56, 0.94, 1.94], 0.05, [0, 0, -s * 0.16])
  box(R, [s * 2.74, 0.22, 0.24], [0.20, 0.66, 1.54], 0.03, [0, 0, -s * 0.16])
  // Forward cyan energy shield emitter blades
  box(H, [s * 2.46, 0.06, 1.38], [0.36, 0.78, 0.56], 0.03, [0, s * 0.14, -s * 0.16])
  box(C, [s * 2.52, 0.06, 1.58], [0.16, 0.62, 0.28], 0.015, [0, s * 0.14, -s * 0.16])
  // Rear twin main thruster cowlings
  tube(H, [s * 2.34, 0.04, -0.92], [s * 2.34, 0.04, -1.42], 0.42, 0.34, 14)
  tube(C, [s * 2.34, 0.04, -1.36], [s * 2.34, 0.04, -1.48], 0.28, 0.22, 12)
  // Under-slung heavy twin-barrel plasma cannons
  const gx = s * 1.36, gy = -0.56
  box(B, [gx, gy + 0.12, 0.42], [0.46, 0.36, 0.92], 0.04)
  for (const bx of [-0.11, 0.11]) {
    tube(S, [gx + bx, gy, 0.78], [gx + bx, gy, 1.72], 0.075, 0.062, 10)
    tube(H, [gx + bx, gy, 1.58], [gx + bx, gy, 1.78], 0.09, 0.085, 10)
  }
  tube(E, [gx, gy, 1.74], [gx, gy, 1.80], 0.06, 0.045, 8)
  bolt([s * 1.52, 0.36, 0.32], [0, 1, 0], 0.045)
  bolt([s * 1.52, 0.36, -0.32], [0, 1, 0], 0.045)
}

// ==============================================================================
// 7. PEREGRINE SNIPER DRONE (游隼狙击机 · Long-Range Rail-Lance Craft)
//    Local +Z faces the player. Needle-sharp railgun fuselage + swept delta wings.
// ==============================================================================
use('sniper')

// Sleek needle fuselage
loftZ(B, [
  [-1.55, 0, 0.04, 0.24, 0.18],
  [-0.85, 0, 0.08, 0.54, 0.34],
  [ 0.10, 0, 0.06, 0.62, 0.36],
  [ 1.05, 0, 0.02, 0.38, 0.24],
  [ 1.75, 0, 0.00, 0.16, 0.12],
], 0.60, 14)

// White-ceramic dorsal stealth cowling & crimson sniper optic lens
loftZ(W, [
  [-0.90, 0, 0.28, 0.42, 0.16],
  [ 0.05, 0, 0.34, 0.56, 0.22],
  [ 0.85, 0, 0.24, 0.32, 0.14],
], 0.56, 14)
tube(H, [0, 0.28, 0.88], [0, 0.26, 1.28], 0.22, 0.18, 14)
tube(E, [0, 0.26, 1.24], [0, 0.26, 1.32], 0.14, 0.12, 12) // Glowing crimson sniper eye

// Extended forward twin-rail electromagnetic sniper lance (+Z up to 2.95m!)
for (const s of [-1, 1]) {
  box(A, [s * 0.14, -0.06, 1.88], [0.09, 0.18, 2.08], 0.015)
  box(S, [s * 0.19, -0.06, 1.98], [0.04, 0.08, 1.76], 0.01)
  box(E, [s * 0.08, -0.06, 2.04], [0.04, 0.09, 1.66], 0.008)
}
for (let k = 0; k < 4; k++) {
  box(H, [0, -0.06, 1.32 + k * 0.44], [0.36, 0.24, 0.08], 0.015)
  box(C, [0, -0.06, 1.32 + k * 0.44], [0.22, 0.06, 0.09], 0.008)
}

// High-aspect swept stealth scissor wings & twin tail stabilizers
for (const s of [-1, 1]) {
  box(B, [s * 1.42, 0.10, -0.34], [2.15, 0.10, 0.68], 0.02, [0, -s * 0.34, s * 0.14])
  box(R, [s * 1.72, 0.18, -0.46], [1.28, 0.06, 0.24], 0.01, [0, -s * 0.34, s * 0.14])
  // Lower counter-angled winglet
  box(A, [s * 1.05, -0.28, -0.48], [1.32, 0.08, 0.42], 0.015, [0, -s * 0.28, -s * 0.28])
  // Tail thruster pods
  tube(H, [s * 0.44, 0.04, -0.92], [s * 0.44, 0.04, -1.52], 0.20, 0.15, 12)
  tube(C, [s * 0.44, 0.04, -1.48], [s * 0.44, 0.04, -1.58], 0.12, 0.09, 10)
}

// ==============================================================================
// 8. ORBITAL CITADEL WARDEN BOSS (轨道守卫者 · Multi-Wing Fortress Dreadnought)
//    Local +Z faces the player. Scaled 2.25x in world -> ~20m wingspan dreadnought!
// ==============================================================================
use('boss')

// Central armored command octagon & stacked reactor ring
loftZ(B, [
  [-2.15, 0,  0.00, 0.92, 0.62],
  [-1.10, 0,  0.14, 1.85, 1.05],
  [ 0.15, 0,  0.18, 2.15, 1.18],
  [ 1.35, 0,  0.08, 1.62, 0.88],
  [ 2.18, 0, -0.05, 0.86, 0.48],
], 0.54, 18)

// White & crimson imperial dorsal armor crown
loftZ(W, [
  [-1.35, 0, 0.72, 1.05, 0.38],
  [ 0.05, 0, 0.96, 1.64, 0.56],
  [ 1.25, 0, 0.78, 1.12, 0.38],
], 0.50, 16)
box(R, [0, 1.32, 0.10], [1.48, 0.36, 2.28], 0.06)
box(Y, [0, 1.54, 0.28], [0.84, 0.16, 1.72], 0.03)
// Towering command bridge crest & twin dorsal orbital antennas
box(B, [0, 1.88, -0.35], [0.76, 0.74, 1.15], 0.05)
box(E, [0, 1.94, 0.24], [0.58, 0.18, 0.10], 0.02)
for (const s of [-1, 1]) {
  tube(S, [s * 0.42, 2.15, -0.58], [s * 0.86, 3.05, -1.35], 0.075, 0.03, 8)
}

// Menacing central Orbital Eye & Laser Emitter Core (+Z)
tube(H, [0, 0.12, 1.82], [0, 0.12, 2.38], 0.68, 0.56, 16)
tube(Y, [0, 0.12, 2.24], [0, 0.12, 2.44], 0.62, 0.54, 16)
tube(E, [0, 0.12, 2.36], [0, 0.12, 2.52], 0.42, 0.34, 16) // Blazing crimson orbital eye
// Armored jaw/brow mandibles framing the eye
box(A, [0, 0.78, 1.88], [1.56, 0.26, 0.88], 0.04, [0.24, 0, 0])
box(A, [0, -0.58, 1.82], [1.38, 0.28, 0.94], 0.04, [-0.22, 0, 0])
// Ventral glowing core reactor
tube(H, [0, -0.96, 0.00], [0, -1.32, 0.00], 0.94, 0.78, 14)
tube(C, [0, -1.24, 0.00], [0, -1.40, 0.00], 0.68, 0.54, 14)

// Colossal Sweeping Twin-Tier Valkyrie Fortress Wings + 4 Engine Pods + Twin Rail Cannons
for (const s of [-1, 1]) {
  // Heavy main wing root truss
  box(A, [s * 2.35, 0.22, -0.10], [2.15, 0.56, 1.86], 0.06, [0, -s * 0.12, s * 0.12])
  box(Y, [s * 2.35, 0.54, -0.05], [1.85, 0.16, 1.24], 0.03, [0, -s * 0.12, s * 0.12])
  // Outer sweeping upper wing blade (reaches ±4.7m!)
  box(B, [s * 3.85, 0.78, -0.45], [2.10, 0.26, 1.42], 0.04, [0, -s * 0.24, s * 0.34])
  box(R, [s * 4.02, 0.94, -0.35], [1.68, 0.14, 0.84], 0.025, [0, -s * 0.24, s * 0.34])
  box(C, [s * 3.72, 0.72, 0.24], [1.45, 0.10, 0.18], 0.015, [0, -s * 0.24, s * 0.34])
  // Outer sweeping lower wing blade
  box(A, [s * 3.45, -0.58, -0.32], [1.82, 0.22, 1.18], 0.04, [0, -s * 0.18, -s * 0.28])
  box(Y, [s * 3.55, -0.68, -0.22], [1.24, 0.12, 0.58], 0.02, [0, -s * 0.18, -s * 0.28])

  // Dual Armored Engine Nacelles per side (inner + outer)
  for (const [ex, ey, ez, er] of [[s * 1.95, 0.18, -1.25, 0.56], [s * 3.18, 0.14, -1.15, 0.44]]) {
    box(B, [ex, ey, ez + 0.35], [er * 1.9, er * 1.8, 1.65], 0.07)
    box(Y, [ex, ey + er * 0.85, ez + 0.35], [er * 1.4, 0.16, 1.25], 0.02)
    tube(H, [ex, ey, ez - 0.35], [ex, ey, ez - 0.92], er * 0.95, er * 0.78, 12)
    tube(C, [ex, ey, ez - 0.86], [ex, ey, ez - 1.00], er * 0.68, er * 0.52, 12)
  }

  // Twin Under-Slung Heavy Orbital Plasma Cannons (+Z up to 3.1m)
  const cx = s * 1.68, cy = -0.68
  box(B, [cx, cy + 0.14, 0.72], [0.64, 0.54, 1.68], 0.05)
  box(R, [cx, cy + 0.42, 0.72], [0.46, 0.14, 1.22], 0.02)
  tube(S, [cx, cy, 1.45], [cx, cy, 2.95], 0.16, 0.13, 12)
  tube(H, [cx, cy, 2.65], [cx, cy, 3.05], 0.21, 0.19, 12)
  tube(E, [cx, cy, 2.98], [cx, cy, 3.08], 0.11, 0.09, 10)
}

// ==============================================================================
// 9. CITADEL AA FLAK TURRET (要塞防空炮塔 · Grounded Twin-Barrel Flak Battery)
//    Local +Z faces target. Mounted on dam decks & highland outposts.
// ==============================================================================
use('turret')

// Heavy octagonal armored base collar
loftY(B, [
  [-1.20, 0, 0, 1.55, 1.55],
  [-0.75, 0, 0, 1.42, 1.42],
  [-0.35, 0, 0, 1.18, 1.18],
], 0.72, 10)
box(Y, [0, -0.78, 0], [2.45, 0.18, 2.45], 0.03)

// Rotating armored gun-house turret
box(A, [0, 0.25, -0.15], [1.72, 1.05, 1.88], 0.07)
box(B, [0, 0.84, -0.22], [1.46, 0.24, 1.52], 0.04)
box(R, [0, 0.34, -0.15], [1.82, 0.24, 1.22], 0.03)
// Optical radar rangefinder drum on roof
box(H, [0, 1.14, 0.12], [0.68, 0.36, 0.62], 0.03)
box(E, [0, 1.14, 0.44], [0.52, 0.16, 0.08], 0.015)
// Twin heavy autocannon barrels (+Z)
for (const s of [-1, 1]) {
  box(B, [s * 0.48, 0.26, 0.88], [0.34, 0.34, 0.74], 0.03)
  tube(S, [s * 0.48, 0.26, 1.18], [s * 0.48, 0.26, 2.52], 0.12, 0.095, 12)
  tube(H, [s * 0.48, 0.26, 2.34], [s * 0.48, 0.26, 2.60], 0.15, 0.14, 12)
  tube(E, [s * 0.48, 0.26, 2.56], [s * 0.48, 0.26, 2.63], 0.075, 0.06, 8)
}

// ==============================================================================
// 10. SHADOW FALCON WINGMAN (影隼-02 · Autonomous Allied Strike Fighter)
//     Local +Z faces flight direction. Sleek white-azure twin-tail interceptor!
// ==============================================================================
use('wingman')

const ZB = 0x2282e8 // allied azure cobalt accent
// Aerodynamic forward-swept stealth fuselage
loftZ(W, [
  [-1.35, 0,  0.02, 0.26, 0.16],
  [-0.55, 0,  0.08, 0.64, 0.30],
  [ 0.35, 0,  0.04, 0.54, 0.26],
  [ 1.35, 0, -0.02, 0.22, 0.14],
  [ 1.85, 0, -0.04, 0.08, 0.06],
], 0.62, 14)
// Dark ventral frame & glowing cyan AI sensor canopy
box(B, [0, -0.18, 0.05], [0.76, 0.16, 1.85], 0.03)
loftZ(C, [
  [ 0.12, 0, 0.28, 0.24, 0.14],
  [ 0.62, 0, 0.30, 0.28, 0.16],
  [ 1.12, 0, 0.20, 0.16, 0.10],
], 0.58, 12)
box(ZB, [0, 0.32, -0.45], [0.46, 0.14, 1.05], 0.02)

for (const s of [-1, 1]) {
  // Forward-swept gull wings with azure ace stripes
  box(W,  [s * 1.18,  0.02, -0.08], [1.62, 0.09, 0.72], 0.02, [0,  s * 0.32,  s * 0.08])
  box(ZB, [s * 1.38,  0.07,  0.02], [1.18, 0.05, 0.28], 0.01, [0,  s * 0.32,  s * 0.08])
  box(C,  [s * 1.86,  0.06,  0.22], [0.22, 0.06, 0.38], 0.01, [0,  s * 0.32,  s * 0.08])
  // Cantilevered twin tail fins
  box(B,  [s * 0.54,  0.42, -0.96], [0.10, 0.68, 0.54], 0.015, [-0.18, 0, -s * 0.36])
  box(ZB, [s * 0.60,  0.56, -1.00], [0.06, 0.26, 0.36], 0.01,  [-0.18, 0, -s * 0.36])
  // Twin rear thruster nozzles + underwing pulse cannons
  tube(H, [s * 0.34,  0.00, -1.05], [s * 0.34,  0.00, -1.48], 0.19, 0.14, 12)
  tube(C, [s * 0.34,  0.00, -1.44], [s * 0.34,  0.00, -1.54], 0.13, 0.10, 10)
  tube(S, [s * 0.66, -0.18,  0.22], [s * 0.66, -0.18,  1.24], 0.055, 0.042, 8)
  tube(C, [s * 0.66, -0.18,  1.22], [s * 0.66, -0.18,  1.30], 0.04, 0.03, 8)
}

// ==============================================================================
// 11. TITAN SIEGE WARSHIP SUB-BOSS (巨像级区域首领 · Quad-Engine Armored Frigate)
//     Local +Z faces target. Scaled 1.95x in world -> imposing 18m siege dreadnought!
// ==============================================================================
use('titan')

// Massive multi-tiered hexagonal siege hull
loftZ(A, [
  [-2.30, 0,  0.00, 1.05, 0.68],
  [-1.15, 0,  0.12, 2.05, 1.05],
  [ 0.25, 0,  0.14, 2.20, 1.12],
  [ 1.55, 0,  0.06, 1.56, 0.84],
  [ 2.45, 0, -0.02, 0.78, 0.44],
], 0.50, 16)

// Heavy crimson-gold dorsal command citadel & radar bridge
box(B, [0, 1.24, -0.25], [1.92, 0.72, 2.65], 0.08)
box(R, [0, 1.66, -0.25], [1.56, 0.24, 2.20], 0.04)
box(B, [0, 2.04, -0.68], [1.08, 0.58, 1.12], 0.05)
box(E, [0, 2.08, -0.08], [0.88, 0.18, 0.10], 0.02)
box(Y, [0, 2.42, -0.68], [1.65, 0.18, 0.24], 0.02)

// Forward Siege Prism Core Emitter (+Z)
tube(H, [0, 0.08, 2.05], [0, 0.08, 2.65], 0.72, 0.58, 14)
tube(Y, [0, 0.08, 2.52], [0, 0.08, 2.74], 0.64, 0.54, 14)
tube(C, [0, 0.08, 2.66], [0, 0.08, 2.84], 0.44, 0.34, 14)
// Armored side jaw shields framing the forward core
for (const s of [-1, 1]) {
  box(B, [s * 1.12, 0.08, 2.15], [0.42, 1.08, 1.26], 0.05, [0, s * 0.24, 0])
  box(Y, [s * 1.26, 0.08, 2.25], [0.16, 0.84, 0.96], 0.02, [0, s * 0.24, 0])
  // Massive Broadside Armored Sponsons (reach ±4.2m!)
  box(B, [s * 2.78, 0.16, -0.12], [1.82, 0.88, 3.15], 0.08)
  box(A, [s * 3.15, 0.22, -0.08], [1.24, 0.68, 2.65], 0.06)
  box(R, [s * 3.74, 0.24, -0.04], [0.24, 0.52, 2.15], 0.03)
  box(Y, [s * 2.86, 0.66, -0.08], [1.46, 0.16, 2.30], 0.03)
  // Twin Heavy Siege Flak Batteries per sponson (+Z)
  for (const [bx, by] of [[s * 2.45, 0.34], [s * 3.15, -0.22]]) {
    tube(S, [bx, by, 1.30], [bx, by, 2.88], 0.15, 0.12, 10)
    tube(H, [bx, by, 2.58], [bx, by, 2.96], 0.20, 0.18, 10)
    tube(E, [bx, by, 2.90], [bx, by, 3.00], 0.10, 0.08, 8)
  }
  // Dual Quad-Thruster Nacelles at Rear (-Z)
  for (const [ex, ey] of [[s * 2.25, 0.18], [s * 3.25, 0.18]]) {
    tube(H, [ex, ey, -1.52], [ex, ey, -2.18], 0.46, 0.36, 12)
    tube(C, [ex, ey, -2.10], [ex, ey, -2.26], 0.32, 0.24, 10)
  }
}

// ==============================================================================
// 12. SWARM DRONE CARRIER (蜂群母舰 · Twin-Hull Airborne Hangar Cruiser)
//     Local +Z faces target. Deploys Hunter drones from dual glowing launch bays!
// ==============================================================================
use('carrier')

// Central armored bridge spine & elevated flight deck
box(B, [0, 0.55, 0.0], [2.45, 0.72, 4.60], 0.08)
box(A, [0, 0.98, 0.10], [2.15, 0.24, 4.25], 0.04)
// Runway landing strips & glowing crimson catapult rail
box(Y, [0, 1.12, 0.30], [0.22, 0.06, 3.60], 0.01)
box(E, [0, 1.13, 1.85], [0.92, 0.08, 0.24], 0.01)
// Offset starboard command island tower
box(B, [1.42, 1.48, -0.55], [0.82, 1.15, 1.85], 0.05)
box(R, [1.42, 2.08, -0.55], [0.68, 0.18, 1.55], 0.03)
box(C, [1.42, 1.72, 0.38], [0.64, 0.22, 0.12], 0.02)
tube(S, [1.42, 2.12, -0.82], [1.42, 3.05, -0.82], 0.08, 0.05, 8)
box(Y, [1.42, 2.90, -0.82], [0.95, 0.12, 0.16], 0.01)

// Twin Catamaran Armored Hangar Pods (Left & Right) with glowing drone launch bays!
for (const s of [-1, 1]) {
  // Structural wing cross-spar
  box(H, [s * 2.15, 0.28, -0.10], [2.45, 0.42, 2.65], 0.05)
  // Massive hangar hull pod
  loftZ(A, [
    [-2.55, s * 3.15, 0.0, 0.85, 0.68],
    [-1.40, s * 3.15, 0.0, 1.32, 0.98],
    [ 1.45, s * 3.15, 0.0, 1.32, 0.98],
    [ 2.55, s * 3.15, 0.0, 0.86, 0.66],
  ], 0.48, 14)
  // Crimson armor trim & dorsal vents
  box(R, [s * 3.15, 0.98, 0.0], [1.65, 0.18, 3.10], 0.03)
  box(Y, [s * 3.92, 0.18, 0.10], [0.22, 0.46, 2.60], 0.02)
  // Forward glowing drone launch bay aperture (+Z)
  box(H, [s * 3.15, -0.05, 2.38], [1.48, 1.05, 0.42], 0.04)
  box(E, [s * 3.15, -0.05, 2.56], [1.14, 0.64, 0.16], 0.02)
  // Cantilevered twin tail fins
  box(B, [s * 3.35, 1.35, -1.78], [0.16, 1.25, 1.05], 0.02, [-0.15, 0, -s * 0.22])
  // Quad Rear Carrier Engines (-Z)
  for (const [ex, ey] of [[s * 2.75, 0.05], [s * 3.55, 0.05]]) {
    tube(H, [ex, ey, -1.95], [ex, ey, -2.58], 0.42, 0.34, 12)
    tube(C, [ex, ey, -2.52], [ex, ey, -2.68], 0.28, 0.22, 10)
  }
}

// ==============================================================================
// Pack quantized vertex streams + 24-ray BVH Ambient Occlusion baking
// ==============================================================================
const chunks = []
const meta = {}

for (const [name, list] of Object.entries(parts)) {
  // Build combined BVH for accurate local cavity AO
  const allPos = []
  for (const { g } of list) {
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) allPos.push(p.getX(i), p.getY(i), p.getZ(i))
  }
  const bvhGeo = new T.BufferGeometry()
  bvhGeo.setAttribute('position', new T.Float32BufferAttribute(allPos, 3))
  const bvh = new MeshBVH(bvhGeo)

  const verts = new Map()
  const vertBuf = []
  const indices = []
  const ray = new T.Ray()
  const co = V(), norm = V(), u = V(), v = V(), dir = V()
  const rayLen = name === 'boss' || name === 'titan' || name === 'carrier' ? 0.65 : name === 'heavy' ? 0.52 : name === 'drone' || name === 'sniper' || name === 'turret' || name === 'wingman' ? 0.42 : 0.28

  for (const { g, col } of list) {
    const pos = g.attributes.position
    const nor = g.attributes.normal
    const r8 = (col >> 16) & 255, g8 = (col >> 8) & 255, b8 = col & 255
    for (let i = 0; i < pos.count; i++) {
      const gx = pos.getX(i), gy = pos.getY(i), gz = pos.getZ(i)
      const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i)
      const px = max(-32767, min(32767, Math.round(gx * SCALE)))
      const py = max(-32767, min(32767, Math.round(gy * SCALE)))
      const pz = max(-32767, min(32767, Math.round(gz * SCALE)))
      const qx = max(-127, min(127, Math.round(nx * 127)))
      const qy = max(-127, min(127, Math.round(ny * 127)))
      const qz = max(-127, min(127, Math.round(nz * 127)))
      const key = `${px},${py},${pz},${qx},${qy},${qz},${r8},${g8},${b8}`
      let idx = verts.get(key)
      if (idx === undefined) {
        let ao = 0
        if (col !== C && col !== E) {
          co.set(gx, gy, gz)
          norm.set(nx, ny, nz).normalize()
          u.set(abs(norm.y) < 0.9 ? 0 : 1, abs(norm.y) < 0.9 ? 1 : 0, 0).cross(norm).normalize()
          v.crossVectors(norm, u)
          for (let k = 0; k < 24; k++) {
            const rad = sqrt((k + 0.5) / 24)
            const a = k * 2.39996323
            dir.copy(norm).multiplyScalar(sqrt(1 - rad * rad))
              .addScaledVector(u, rad * sin(a))
              .addScaledVector(v, rad * cos(a))
            ray.origin.copy(co).addScaledVector(norm, 0.004)
            ray.direction.copy(dir)
            const hit = bvh.raycastFirst(ray, T.DoubleSide, 0, rayLen)
            if (hit) ao += 1 - hit.distance / rayLen
          }
        }
        const aoByte = max(92, min(255, Math.round(255 * (1 - ao * 0.032))))
        const buf = Buffer.allocUnsafe(13)
        buf.writeInt16LE(px, 0)
        buf.writeInt16LE(py, 2)
        buf.writeInt16LE(pz, 4)
        buf.writeInt8(qx, 6)
        buf.writeInt8(qy, 7)
        buf.writeInt8(qz, 8)
        buf.writeUInt8(r8, 9)
        buf.writeUInt8(g8, 10)
        buf.writeUInt8(b8, 11)
        buf.writeUInt8(aoByte, 12)
        idx = verts.size
        verts.set(key, idx)
        vertBuf.push(buf)
      }
      indices.push(idx)
    }
  }
  if (verts.size >= 65536) throw new Error(`${name} exceeded 65535 verts: ${verts.size}`)
  meta[name] = [verts.size, indices.length]
  const idxBuf = Buffer.allocUnsafe(indices.length * 2)
  for (let i = 0; i < indices.length; i++) idxBuf.writeUInt16LE(indices[i], i * 2)
  chunks.push(Buffer.concat(vertBuf), idxBuf)
}

const out = Buffer.concat(chunks)
fs.writeFileSync('props.bin', out)
fs.writeFileSync('props.json', JSON.stringify({ scale: SCALE, sections: meta }))
console.log('Baked props:', meta, 'bytes:', out.length)
