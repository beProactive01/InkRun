import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// 8 Sculpted Cel-Shaded Mecha Weapons + Two-Handed IK Anchors + Left Forearm Stabilizer + Missile Pod
// Coordinate Frame (CRITICAL for motion.js IK & pose):
//   -Y = toward muzzle   |   +Y = toward stock   |   +Z = top/optics   |   -Z = grips/magazine   |   X = width
// All armor parts compute vertex `color` AND geometric cavity `ao` so ink.js shades bevels & crevices cleanly.
export function createMechaArsenal(elbows, hero, mat) {
  const gunPivot = new T.Group()
  gunPivot.rotation.order = 'YXZ'
  gunPivot.position.set(0.42, 0.60, -0.54)
  gunPivot.rotation.set(-Math.PI / 2, Math.PI + 0.54, 0.08)
  gunPivot.scale.setScalar(1.42)
  hero.add(gunPivot)

  const PI = Math.PI
  const _col = new T.Color()

  // Curated mecha palette (dark frame/ink contrasts warm ceramic & bold faction accents)
  const ink = 0x161b28
  const darkMetal = 0x202736
  const gunmetal = 0x313c50
  const steel = 0x6b7e94
  const chrome = 0xa8b8cc
  const ceramic = 0xf2e9d8
  const ceramicDim = 0xd9cfc0
  const hazard = 0xf06e1c
  const hazardDark = 0xb84610
  const gold = 0xf2b628
  const goldDark = 0xbd8416
  const amber = 0xffaa24
  const cyan = 0x3ef4ff
  const magenta = 0xff3490
  const violet = 0xb85cff
  const obsidian = 0x2a2146
  const obsMid = 0x52318c

  // -------------------------------------------------------------------------
  // Sculptural Geometry Helpers (with vertex color + cavity AO for cel shader)
  // -------------------------------------------------------------------------
  function prep(geo, hex, aoMin = 0.58, aoMax = 1.0) {
    const g = geo.index ? geo.toNonIndexed() : geo
    if (!g.attributes.normal) g.computeVertexNormals()
    const pos = g.attributes.position
    const norm = g.attributes.normal
    const n = pos.count
    const col = new Float32Array(n * 3)
    const ao = new Float32Array(n)
    _col.setHex(hex)
    for (let i = 0; i < n; i++) {
      const nz = norm ? norm.getZ(i) : 0.4
      const ny = norm ? norm.getY(i) : 0.0
      const up = 0.5 + 0.5 * Math.max(-1, Math.min(1, nz * 0.8 + ny * 0.25))
      col[i * 3] = _col.r
      col[i * 3 + 1] = _col.g
      col[i * 3 + 2] = _col.b
      ao[i] = aoMin + (aoMax - aoMin) * up
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3))
    g.setAttribute('ao', new T.BufferAttribute(ao, 1))
    if (g.attributes.uv) g.deleteAttribute('uv')
    return g
  }

  function part(parent, geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, aoMin = 0.58) {
    const m = new T.Mesh(prep(geo, hex, aoMin, 1.0), mat)
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, rz)
    parent.add(m)
    return m
  }

  const glowMatCache = new Map()
  function getGlowMat(hex, additive = false, opacity = 1) {
    const key = `${hex}_${additive}_${opacity}`
    let gm = glowMatCache.get(key)
    if (!gm) {
      gm = new T.MeshBasicMaterial({
        color: hex,
        ...(additive ? { transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false } : {}),
      })
      glowMatCache.set(key, gm)
    }
    return gm
  }

  function glowPart(parent, geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, additive = false, opacity = 1) {
    const m = new T.Mesh(geo, getGlowMat(hex, additive, opacity))
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, rz)
    m.layers.set(1)
    parent.add(m)
    return m
  }

  // Extrude a 2D polygon defined in weapon side-profile (y, z) along the X width axis!
  function sidePlate(parent, ptsYZ, thick, bevel, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, aoMin = 0.56) {
    const sh = new T.Shape()
    sh.moveTo(ptsYZ[0][0], ptsYZ[0][1])
    for (let i = 1; i < ptsYZ.length; i++) sh.lineTo(ptsYZ[i][0], ptsYZ[i][1])
    sh.closePath()
    const g = new T.ExtrudeGeometry(sh, {
      depth: thick,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 6,
    })
    // Shape X=y, Y=z, Extrude Z=x  -> map to weapon (X=x, Y=y, Z=z) with det=+1 (no flip!)
    g.translate(0, 0, -thick * 0.5)
    g.rotateZ(PI / 2)
    g.rotateY(PI / 2)
    return part(parent, g, hex, x, y, z, rx, ry, rz, aoMin)
  }

  // Extrude a 2D polygon with a hollow cutout hole in weapon side-profile (y, z)
  function sideFrame(parent, outerYZ, holeYZ, thick, bevel, hex, x = 0, y = 0, z = 0, aoMin = 0.55) {
    const sh = new T.Shape()
    sh.moveTo(outerYZ[0][0], outerYZ[0][1])
    for (let i = 1; i < outerYZ.length; i++) sh.lineTo(outerYZ[i][0], outerYZ[i][1])
    sh.closePath()
    const hole = new T.Path()
    hole.moveTo(holeYZ[0][0], holeYZ[0][1])
    for (let i = 1; i < holeYZ.length; i++) hole.lineTo(holeYZ[i][0], holeYZ[i][1])
    hole.closePath()
    sh.holes.push(hole)
    const g = new T.ExtrudeGeometry(sh, {
      depth: thick, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1,
    })
    g.translate(0, 0, -thick * 0.5)
    g.rotateZ(PI / 2)
    g.rotateY(PI / 2)
    return part(parent, g, hex, x, y, z, 0, 0, 0, aoMin)
  }

  // Extrude a 2D wing/plate defined in horizontal plane (x, y) along Z thickness
  function flatPlate(parent, ptsXY, thick, bevel, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, aoMin = 0.6) {
    const sh = new T.Shape()
    sh.moveTo(ptsXY[0][0], ptsXY[0][1])
    for (let i = 1; i < ptsXY.length; i++) sh.lineTo(ptsXY[i][0], ptsXY[i][1])
    sh.closePath()
    const g = new T.ExtrudeGeometry(sh, {
      depth: thick, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1,
    })
    g.translate(0, 0, -thick * 0.5)
    return part(parent, g, hex, x, y, z, rx, ry, rz, aoMin)
  }

  // Extrude a 2D polygon defined in cross-section (x, z) along the Y barrel axis
  function crossExtrude(parent, ptsXZ, len, bevel, hex, x = 0, y = 0, z = 0, aoMin = 0.58) {
    const sh = new T.Shape()
    sh.moveTo(ptsXZ[0][0], ptsXZ[0][1])
    for (let i = 1; i < ptsXZ.length; i++) sh.lineTo(ptsXZ[i][0], ptsXZ[i][1])
    sh.closePath()
    const g = new T.ExtrudeGeometry(sh, {
      depth: len, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1,
    })
    g.translate(0, 0, -len * 0.5)
    g.rotateX(PI / 2)
    return part(parent, g, hex, x, y, z, 0, 0, 0, aoMin)
  }

  // Multi-section lofted hull along Y axis (each ring: { y, pts: [[x, z], ...] })
  function loftY(parent, rings, hex, x = 0, y = 0, z = 0, aoMin = 0.56) {
    const verts = []
    const m = rings[0].pts.length
    const tri = (a, b, c) => verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
    const p3 = (r, j) => [r.pts[j][0], r.y, r.pts[j][1]]
    for (let i = 0; i < rings.length - 1; i++) {
      const r0 = rings[i], r1 = rings[i + 1]
      for (let j = 0; j < m; j++) {
        const jn = (j + 1) % m
        const a = p3(r0, j), b = p3(r0, jn), c = p3(r1, jn), d = p3(r1, j)
        tri(a, b, c); tri(a, c, d)
      }
    }
    const cap = (r, flip) => {
      let cx = 0, cz = 0
      for (const p of r.pts) { cx += p[0]; cz += p[1] }
      cx /= m; cz /= m
      const ctr = [cx, r.y, cz]
      for (let j = 0; j < m; j++) {
        const a = p3(r, j), b = p3(r, (j + 1) % m)
        if (flip) tri(ctr, b, a); else tri(ctr, a, b)
      }
    }
    cap(rings[0], true)
    cap(rings[rings.length - 1], false)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    g.computeVertexNormals()
    return part(parent, g, hex, x, y, z, 0, 0, 0, aoMin)
  }

  // Revolved body along Y axis (pts = [[radius, y], ...])
  function lathe(parent, pts, segs, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, aoMin = 0.56) {
    const v2 = pts.map(([r, py]) => new T.Vector2(Math.max(0.001, r), py))
    return part(parent, new T.LatheGeometry(v2, segs), hex, x, y, z, rx, ry, rz, aoMin)
  }

  // Tube along 3D curve (conduits, braided hoses, curved feed rails)
  function conduit(parent, pts3, rad, hex, glow = false, segs = 14) {
    const curve = new T.CatmullRomCurve3(pts3.map(([px, py, pz]) => new T.Vector3(px, py, pz)))
    const geo = new T.TubeGeometry(curve, segs, rad, 7, false)
    return glow ? glowPart(parent, geo, hex) : part(parent, geo, hex, 0, 0, 0, 0, 0, 0, 0.52)
  }

  // Hex / beveled octagon cross-section generator for loftY
  const octPts = (w, h, ch = 0.34, cz = 0) => [
    [-w * (1 - ch), h + cz], [w * (1 - ch), h + cz],
    [w, h * (1 - ch) + cz], [w, -h * (1 - ch) + cz],
    [w * (1 - ch), -h + cz], [-w * (1 - ch), -h + cz],
    [-w, -h * (1 - ch) + cz], [-w, h * (1 - ch) + cz],
  ]

  // Crisp tactical Picatinny rail along Y (top at z)
  function rail(parent, yStart, yEnd, z, width = 0.056, baseHex = ink, toothHex = darkMetal) {
    const len = Math.abs(yEnd - yStart)
    const yc = (yStart + yEnd) * 0.5
    part(parent, new RoundedBoxGeometry(width, len, 0.018, 1, 0.004), baseHex, 0, yc, z, 0, 0, 0, 0.5)
    const step = 0.052
    const cnt = Math.max(2, Math.floor(len / step))
    for (let i = 0; i < cnt; i++) {
      const yy = yc - len * 0.44 + (len * 0.88) * (i / Math.max(1, cnt - 1))
      part(parent, new T.BoxGeometry(width * 0.94, 0.022, 0.012), toothHex, 0, yy, z + 0.012, 0, 0, 0, 0.62)
    }
  }

  // Ergonomic angled pistol grip + pommel + trigger guard loop + trigger blade
  function pistolGrip(parent, y, z, _angle = 0.34, hex = darkMetal, accent = gunmetal) {
    const g = new T.Group()
    g.position.set(0, y, z)
    sidePlate(g, [
      [-0.035, 0.055], [0.038, 0.055],
      [0.088, -0.095], [0.072, -0.135],
      [-0.004, -0.135], [-0.032, -0.06],
    ], 0.044, 0.009, hex, 0, 0, 0, 0, 0, 0, 0.52)
    // Side grip panel relief
    for (const s of [-1, 1]) {
      sidePlate(g, [[-0.015, 0.02], [0.03, 0.02], [0.062, -0.085], [0.01, -0.085]], 0.012, 0.004, accent, s * 0.028, 0, 0, 0, 0, 0, 0.6)
    }
    // Pommel cap
    part(g, new RoundedBoxGeometry(0.064, 0.088, 0.02, 1, 0.005), ink, 0, 0.034, -0.138, 0, 0, 0, 0.45)
    // Trigger guard loop + curved trigger
    sideFrame(g,
      [[-0.015, 0.045], [-0.125, 0.045], [-0.125, -0.03], [-0.022, -0.038]],
      [[-0.032, 0.028], [-0.105, 0.028], [-0.105, -0.014], [-0.036, -0.02]],
      0.018, 0.003, ink, 0, 0, 0, 0.5)
    sidePlate(g, [[-0.048, 0.03], [-0.06, 0.03], [-0.068, -0.005], [-0.056, -0.006]], 0.012, 0.002, steel, 0, 0, 0, 0, 0, 0, 0.7)
    parent.add(g)
  }

  // Angled tactical foregrip with rubberized ribbing
  function foreGrip(parent, y, z, hex = darkMetal, accent = steel) {
    sidePlate(parent, [
      [-0.048, 0.045], [0.052, 0.045],
      [0.025, -0.115], [-0.028, -0.108],
    ], 0.046, 0.008, hex, 0, y, z, 0, 0, 0, 0.52)
    for (let i = 0; i < 3; i++) {
      part(parent, new T.BoxGeometry(0.066, 0.055, 0.012), accent, 0, y + (i - 1) * 0.005, z - 0.02 - i * 0.03, -0.2, 0, 0, 0.62)
    }
  }

  // Precision telescopic optic / sniper scope with dual rings, turrets & glowing lens
  function opticScope(parent, y, z, len = 0.52, rad = 0.044, lensHex = cyan, hood = true) {
    const sg = new T.Group()
    sg.position.set(0, y, z)
    // Dual mount rings + clamp bases
    for (const my of [-len * 0.24, len * 0.24]) {
      part(sg, new RoundedBoxGeometry(rad * 1.9, 0.046, rad * 1.85, 1, 0.008), ink, 0, my, -rad * 0.65, 0, 0, 0, 0.5)
      part(sg, new T.CylinderGeometry(rad * 1.18, rad * 1.18, 0.042, 12), darkMetal, 0, my, 0, 0, 0, 0, 0.55)
    }
    // Revolved main scope body: ocular bell -> tube -> objective bell -> sunshade
    const l2 = len * 0.5
    lathe(sg, [
      [rad * 1.24, -l2],
      [rad * 1.26, -l2 + 0.09],
      [rad * 0.88, -l2 + 0.16],
      [rad * 0.82, 0.04],
      [rad * 1.08, l2 - 0.12],
      [rad * 1.06, l2],
    ], 14, gunmetal, 0, 0, 0, 0, 0, 0, 0.58)
    // Slanted sunshade lip
    if (hood) {
      sidePlate(sg, [[-l2 - 0.07, rad * 0.9], [-l2, rad * 1.24], [-l2, -rad * 1.24], [-l2 - 0.03, -rad * 1.0]], rad * 1.8, 0.006, ink, 0, 0, 0, 0, 0, 0, 0.48)
    }
    // Dark recessed aperture + glowing front objective & rear ocular lenses
    part(sg, new T.CylinderGeometry(rad * 1.08, rad * 1.08, 0.016, 12), ink, 0, -l2 - 0.008, 0)
    glowPart(sg, new T.CylinderGeometry(rad * 0.88, rad * 0.88, 0.018, 12), lensHex, 0, -l2 - 0.012, 0)
    glowPart(sg, new T.CylinderGeometry(rad * 0.72, rad * 0.72, 0.014, 12), lensHex, 0, l2 + 0.006, 0, 0, 0, 0, true, 0.65)
    // Windage & elevation adjustment turrets
    part(sg, new T.CylinderGeometry(rad * 0.42, rad * 0.46, rad * 0.55, 8), ink, 0, 0.02, rad * 1.06, PI / 2, 0, 0)
    part(sg, new T.CylinderGeometry(rad * 0.42, rad * 0.46, rad * 0.55, 8), ink, rad * 1.06, 0.02, 0, 0, 0, PI / 2)
    glowPart(sg, new T.BoxGeometry(0.014, 0.04, 0.014), lensHex, 0, 0.02, rad * 1.35)
    parent.add(sg)
  }

  // Hollow holographic reflex sight (open frame + glowing tinted reticle glass)
  function holoSight(parent, y, z, w = 0.095, h = 0.088, len = 0.16, hex = cyan) {
    const hg = new T.Group()
    hg.position.set(0, y, z)
    part(hg, new RoundedBoxGeometry(w, len, 0.026, 1, 0.006), ink, 0, 0, -h * 0.38, 0, 0, 0, 0.5)
    // Protective outer hood frame (2 vertical walls + sloped top roof)
    for (const s of [-1, 1]) {
      sidePlate(hg, [[-len * 0.48, -h * 0.3], [len * 0.44, -h * 0.3], [len * 0.3, h * 0.48], [-len * 0.38, h * 0.48]], 0.014, 0.004, darkMetal, s * (w * 0.46), 0, 0, 0, 0, 0, 0.58)
    }
    part(hg, new RoundedBoxGeometry(w * 1.04, len * 0.68, 0.014, 1, 0.004), gunmetal, 0, -0.006, h * 0.49)
    // Translucent cyan glass pane + crisp central reticle dot
    glowPart(hg, new T.BoxGeometry(w * 0.72, 0.008, h * 0.62), hex, 0, -len * 0.2, h * 0.08, 0, 0, 0, true, 0.32)
    glowPart(hg, new T.BoxGeometry(0.014, 0.012, 0.014), 0xffffff, 0, -len * 0.2, h * 0.08)
    glowPart(hg, new T.BoxGeometry(0.036, 0.012, 0.006), hex, 0, -len * 0.2, h * 0.08)
    parent.add(hg)
  }

  // Vented tactical muzzle brake with dark hollow bore & angled baffle slots
  function muzzleBrake(parent, y, z, w = 0.095, h = 0.115, len = 0.19, bodyHex = ink, accentHex = steel, boreR = 0.032) {
    crossExtrude(parent, octPts(w * 0.5, h * 0.5, 0.32), len, 0.009, bodyHex, 0, y, z, 0.46)
    // Side baffle ribs
    for (const s of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        part(parent, new T.BoxGeometry(w * 0.24, 0.022, h * 0.54), accentHex, s * (w * 0.44), y - 0.03 + i * 0.055, z, 0, 0, 0, 0.64)
      }
    }
    // Recessed dark bore cavity
    part(parent, new T.CylinderGeometry(boreR, boreR, 0.02, 10), 0x090b10, 0, y - len * 0.5 - 0.006, z, 0, 0, 0, 0.2)
  }

  // Side louver cooling vents with subtle internal glowing radiator core
  function coolingVents(parent, xSide, yStart, yEnd, z, count = 4, glowHex = null, slatHex = darkMetal) {
    const len = Math.abs(yEnd - yStart)
    const yc = (yStart + yEnd) * 0.5
    if (glowHex != null) {
      glowPart(parent, new T.BoxGeometry(0.012, len * 0.88, 0.032), glowHex, xSide * 0.96, yc, z, 0, 0, 0, true, 0.88)
    }
    for (let i = 0; i < count; i++) {
      const yy = yc - len * 0.4 + (len * 0.8) * (i / Math.max(1, count - 1))
      part(parent, new T.BoxGeometry(0.018, 0.026, 0.058), slatHex, xSide, yy, z, 0.36, 0, 0, 0.52)
    }
  }

  // -------------------------------------------------------------------------
  // Articulated Mecha Gauntlets + Left Forearm Compact Energy Stabilizer Shield
  // -------------------------------------------------------------------------
  for (let i = 0; i < 2; i++) {
    if (!elbows?.[i]) continue
    const g = new T.Group()
    g.position.set(0, -0.58, 0)
    part(g, new RoundedBoxGeometry(0.155, 0.17, 0.165, 2, 0.022), ceramic, 0, 0.09, 0)
    part(g, new T.BoxGeometry(0.164, 0.022, 0.12), darkMetal, 0, 0.14, 0)
    glowPart(g, new T.BoxGeometry(0.162, 0.026, 0.172), cyan, 0, 0.015, 0)
    part(g, new RoundedBoxGeometry(0.135, 0.12, 0.15, 2, 0.02), ceramic, 0, -0.04, 0.01)
    part(g, new T.BoxGeometry(0.145, 0.036, 0.05), amber, 0, -0.055, 0.072)
    part(g, new RoundedBoxGeometry(0.125, 0.08, 0.11, 2, 0.016), ink, 0, -0.10, -0.03)
    if (i === 0) {
      sidePlate(g, [[-0.19, -0.07], [0.21, -0.06], [0.16, 0.10], [-0.22, 0.08]], 0.042, 0.012, ceramic, 0.115, 0.16, 0.02, 0.06, 0, -0.12)
      glowPart(g, new T.BoxGeometry(0.022, 0.40, 0.042), cyan, 0.142, 0.17, 0.078)
    }
    elbows[i].add(g)
  }

  // 3D Star-Burst Additive Muzzle Flash (attached to active muzzle)
  const muzzleFlash = new T.Group()
  const flashMatOuter = new T.MeshBasicMaterial({ color: 0xffa826, transparent: true, opacity: 0.92, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
  const flashMatInner = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
  const flashConeGeo = new T.ConeGeometry(0.18, 1.05, 5); flashConeGeo.rotateX(PI); flashConeGeo.translate(0, -0.5, 0)
  const flashCoreGeo = new T.ConeGeometry(0.10, 0.65, 5); flashCoreGeo.rotateX(PI); flashCoreGeo.translate(0, -0.32, 0)
  const fOuter = new T.Mesh(flashConeGeo, flashMatOuter); fOuter.layers.set(1); muzzleFlash.add(fOuter)
  const fInner = new T.Mesh(flashCoreGeo, flashMatInner); fInner.layers.set(1); muzzleFlash.add(fInner)
  const petalGeo = new T.PlaneGeometry(0.62, 0.14)
  for (let i = 0; i < 4; i++) {
    const p = new T.Mesh(petalGeo, flashMatOuter)
    p.rotation.set(PI / 2, 0, i * PI / 4); p.position.y = -0.06; p.layers.set(1); muzzleFlash.add(p)
  }
  muzzleFlash.visible = false

  // =========================================================================
  // 1. PULSE CARBINE — Sculpted Ceramic/Slate/Cyan Sci-Fi Bullpup Rifle
  // =========================================================================
  const pulseGroup = new T.Group()
  // Angular stepped upper receiver silhouette
  sidePlate(pulseGroup, [
    [-0.56, 0.01], [-0.46, 0.115], [0.22, 0.115], [0.38, 0.095],
    [0.44, 0.04], [0.44, -0.045], [0.16, -0.055], [-0.52, -0.045],
  ], 0.102, 0.015, ceramic, 0, 0, 0.02, 0, 0, 0, 0.62)
  // Dark chamfered lower receiver + dust cover ejection port
  sidePlate(pulseGroup, [
    [-0.44, -0.01], [0.32, -0.01], [0.34, -0.065], [0.06, -0.07],
    [-0.08, -0.045], [-0.44, -0.055],
  ], 0.092, 0.01, darkMetal, 0, 0, 0.01, 0, 0, 0, 0.5)
  part(pulseGroup, new T.BoxGeometry(0.016, 0.15, 0.052), ink, -0.068, -0.18, 0.058)
  part(pulseGroup, new T.BoxGeometry(0.014, 0.11, 0.036), chrome, -0.07, -0.16, 0.058)
  // Rubberized cheek riser + armored buttpad with recessed sling slot
  sidePlate(pulseGroup, [[0.14, 0.115], [0.36, 0.112], [0.39, 0.082], [0.12, 0.082]], 0.088, 0.01, gunmetal, 0, 0, 0.02)
  sidePlate(pulseGroup, [[0.38, 0.095], [0.48, 0.095], [0.50, -0.085], [0.40, -0.075]], 0.106, 0.012, ink, 0, 0, 0.01, 0, 0, 0, 0.45)
  // Tapered octagonal handguard shroud + side louver cooling vents + glowing cyan rails
  loftY(pulseGroup, [
    { y: -0.94, pts: octPts(0.066, 0.072, 0.36, 0.04) },
    { y: -0.56, pts: octPts(0.082, 0.086, 0.34, 0.04) },
    { y: -0.34, pts: octPts(0.078, 0.082, 0.34, 0.04) },
  ], gunmetal, 0, 0, 0, 0.55)
  // Upper ceramic handguard armor cap
  sidePlate(pulseGroup, [[-0.90, 0.088], [-0.46, 0.118], [-0.44, 0.05], [-0.88, 0.05]], 0.112, 0.01, ceramic, 0, 0, 0.02)
  for (const s of [-1, 1]) {
    coolingVents(pulseGroup, s * 0.078, -0.84, -0.48, 0.045, 5, cyan, ink)
    glowPart(pulseGroup, new T.BoxGeometry(0.012, 0.42, 0.016), cyan, s * 0.068, -0.10, 0.09)
  }
  // Full top Picatinny rail + open holographic reflex sight
  rail(pulseGroup, -0.88, 0.24, 0.138, 0.056)
  holoSight(pulseGroup, -0.16, 0.195, 0.096, 0.092, 0.17, cyan)
  // Stepped fluted steel barrel + gas block + vented compensator + braided side power conduit
  lathe(pulseGroup, [
    [0.042, -0.68], [0.036, -0.78], [0.034, -1.08], [0.042, -1.10], [0.032, -1.16],
  ], 12, steel, 0, 0, 0.04, 0, 0, 0, 0.62)
  part(pulseGroup, new RoundedBoxGeometry(0.076, 0.09, 0.10, 1, 0.008), gunmetal, 0, -0.96, 0.055)
  muzzleBrake(pulseGroup, -1.21, 0.04, 0.094, 0.108, 0.18, ink, ceramic, 0.030)
  glowPart(pulseGroup, new T.BoxGeometry(0.098, 0.022, 0.032), cyan, 0, -1.14, 0.04)
  conduit(pulseGroup, [[0.068, -0.04, 0.01], [0.094, -0.26, -0.02], [0.088, -0.52, 0.01]], 0.011, darkMetal)
  // Grips
  pistolGrip(pulseGroup, 0.10, -0.05, 0.25, ink, ceramicDim)
  foreGrip(pulseGroup, -0.34, -0.048, ink, cyan)
  // Curved ribbed bullpup magazine with luminous cyan charge strip
  const pulseMag = new T.Group(); pulseMag.position.set(0, -0.14, -0.16)
  sidePlate(pulseMag, [[-0.065, 0.13], [0.062, 0.13], [0.098, -0.10], [-0.036, -0.115]], 0.064, 0.008, ink, 0, 0, 0, 0, 0, 0, 0.48)
  for (let i = 0; i < 3; i++) part(pulseMag, new T.BoxGeometry(0.076, 0.018, 0.19), gunmetal, 0, -0.02 + i * 0.025, -0.01)
  glowPart(pulseMag, new T.BoxGeometry(0.082, 0.026, 0.15), cyan, 0, 0.038, -0.005)
  pulseGroup.add(pulseMag)
  const pulseMuzzle = new T.Object3D(); pulseMuzzle.position.set(0, -1.32, 0.04); pulseGroup.add(pulseMuzzle)
  const pulseGrip = new T.Object3D(); pulseGrip.position.set(0, 0.12, -0.09); pulseGroup.add(pulseGrip)
  const pulseForegrip = new T.Object3D(); pulseForegrip.position.set(0, -0.32, -0.09); pulseGroup.add(pulseForegrip)
  const pulseBreech = new T.Object3D(); pulseBreech.position.set(-0.09, -0.20, 0.06); pulseGroup.add(pulseBreech)
  gunPivot.add(pulseGroup)

  // =========================================================================
  // 2. FLAK SCATTER CANNON — Wide Twin-Bore Hazard-Orange Breaching Shotgun
  // =========================================================================
  const scatterGroup = new T.Group()
  // Brutalist stepped receiver chassis + sloped armored hazard cowl
  sidePlate(scatterGroup, [
    [-0.56, 0.02], [-0.44, 0.135], [0.24, 0.135], [0.32, 0.08],
    [0.32, -0.055], [-0.48, -0.065], [-0.56, -0.03],
  ], 0.25, 0.018, gunmetal, 0, 0, 0.02, 0, 0, 0, 0.56)
  sidePlate(scatterGroup, [
    [-0.54, 0.045], [-0.40, 0.15], [-0.08, 0.15], [-0.02, 0.085],
    [-0.08, 0.03], [-0.54, 0.025],
  ], 0.285, 0.016, hazard, 0, 0, 0.025, 0, 0, 0, 0.65)
  // Diagonal hazard stripe plates along front cowl
  for (let i = 0; i < 3; i++) {
    part(scatterGroup, new T.BoxGeometry(0.325, 0.042, 0.068), i % 2 ? ink : gold, 0, -0.45 + i * 0.09, 0.115, 0.35, 0, 0)
  }
  // Top rail + armored ghost-ring rear sight + front amber fiber sight blade
  rail(scatterGroup, -0.48, 0.22, 0.168, 0.072)
  part(scatterGroup, new T.TorusGeometry(0.032, 0.008, 6, 12), ink, 0, 0.16, 0.215, PI / 2, 0, 0)
  glowPart(scatterGroup, new T.BoxGeometry(0.022, 0.025, 0.032), amber, 0, -0.92, 0.145)
  // Twin huge stepped heavy barrels + barrel clamp yoke + forked box breaching brakes
  for (const s of [-1, 1]) {
    lathe(scatterGroup, [
      [0.066, -0.46], [0.068, -0.78], [0.076, -0.80], [0.062, -0.86], [0.062, -0.94],
    ], 12, ink, s * 0.092, 0, 0.04, 0, 0, 0, 0.48)
    muzzleBrake(scatterGroup, -0.98, 0.04, 0.132, 0.165, 0.19, darkMetal, hazard, 0.048)
    part(scatterGroup, new T.BoxGeometry(0.145, 0.036, 0.172), hazard, s * 0.092, -0.91, 0.04)
    // Exposed steel pump guide rod underneath
    part(scatterGroup, new T.CylinderGeometry(0.014, 0.014, 0.46, 8), chrome, s * 0.092, -0.56, -0.055)
    coolingVents(scatterGroup, s * 0.162, -0.46, -0.14, 0.075, 4, amber, ink)
  }
  part(scatterGroup, new RoundedBoxGeometry(0.32, 0.075, 0.165, 1, 0.01), hazard, 0, -0.78, 0.02)
  // Heavy angled recoil stock with rubber buttpad
  sidePlate(scatterGroup, [[0.20, 0.11], [0.46, 0.095], [0.49, -0.09], [0.22, -0.055]], 0.15, 0.016, gunmetal, 0, 0, 0.01)
  part(scatterGroup, new RoundedBoxGeometry(0.175, 0.06, 0.21, 1, 0.01), ink, 0, 0.47, 0.0)
  // Grips
  pistolGrip(scatterGroup, 0.11, -0.06, 0.26, ink, hazard)
  foreGrip(scatterGroup, -0.34, -0.07, hazard, ink)
  // Twin oversized side-saddle rotary drum magazines with spokes & glowing shell rings
  const scatterMag = new T.Group(); scatterMag.position.set(0, -0.18, -0.15)
  for (const s of [-1, 1]) {
    const drum = new T.Group()
    drum.position.set(s * 0.175, 0, 0)
    part(drum, new T.CylinderGeometry(0.155, 0.155, 0.125, 16), ink, 0, 0, 0, 0, 0, PI / 2, 0.48)
    part(drum, new T.CylinderGeometry(0.122, 0.122, 0.142, 14), hazard, 0, 0, 0, 0, 0, PI / 2, 0.65)
    part(drum, new T.CylinderGeometry(0.052, 0.052, 0.16, 10), gunmetal, 0, 0, 0, 0, 0, PI / 2)
    glowPart(drum, new T.TorusGeometry(0.09, 0.011, 6, 14), amber, s * 0.074, 0, 0, 0, PI / 2, 0)
    for (let k = 0; k < 4; k++) {
      part(drum, new T.BoxGeometry(0.152, 0.022, 0.22), darkMetal, 0, 0, 0, k * PI / 4, 0, 0)
    }
    scatterMag.add(drum)
  }
  part(scatterMag, new RoundedBoxGeometry(0.26, 0.14, 0.11, 1, 0.01), darkMetal, 0, 0, 0.04)
  scatterGroup.add(scatterMag)
  const scatterMuzzle = new T.Object3D(); scatterMuzzle.position.set(0, -1.10, 0.04); scatterGroup.add(scatterMuzzle)
  const scatterGrip = new T.Object3D(); scatterGrip.position.set(0, 0.12, -0.10); scatterGroup.add(scatterGrip)
  const scatterForegrip = new T.Object3D(); scatterForegrip.position.set(0, -0.34, -0.10); scatterGroup.add(scatterForegrip)
  const scatterBreech = new T.Object3D(); scatterBreech.position.set(-0.18, -0.22, 0.06); scatterGroup.add(scatterBreech)
  scatterGroup.visible = false
  gunPivot.add(scatterGroup)

  // =========================================================================
  // 3. LANCE RAILGUN — 2.8m Split-Rail Anti-Materiel Electromagnetic Sniper
  // =========================================================================
  const railGroup = new T.Group()
  // Heavy angular anti-materiel chassis
  sidePlate(railGroup, [
    [-0.64, 0.02], [-0.46, 0.135], [0.28, 0.135], [0.56, 0.115],
    [0.62, 0.02], [0.56, -0.075], [0.22, -0.045], [-0.58, -0.065],
  ], 0.116, 0.016, ink, 0, 0, 0.02, 0, 0, 0, 0.48)
  // Ceramic sculpted armor cheek/flank cowls
  sidePlate(railGroup, [
    [-0.50, 0.03], [-0.36, 0.12], [0.16, 0.12], [0.22, 0.06],
    [0.08, -0.02], [-0.48, -0.02],
  ], 0.148, 0.014, ceramic, 0, 0, 0.03, 0, 0, 0, 0.65)
  // Skeletonized sniper buttstock with adjustable cheek rest + monopod foot
  sideFrame(railGroup,
    [[0.26, 0.08], [0.56, 0.08], [0.58, -0.07], [0.26, -0.04]],
    [[0.31, 0.045], [0.50, 0.045], [0.51, -0.038], [0.31, -0.018]],
    0.092, 0.008, gunmetal, 0, 0, 0.01)
  part(railGroup, new RoundedBoxGeometry(0.112, 0.055, 0.21, 1, 0.008), ink, 0, 0.60, 0.01)
  // Top rail + huge precision long-range sniper optic
  rail(railGroup, -0.60, 0.20, 0.155, 0.058)
  opticScope(railGroup, -0.22, 0.228, 0.68, 0.046, magenta, true)
  // Twin ultra-long split electromagnetic rails + outer ceramic shields + glowing inner tracks
  for (const s of [-1, 1]) {
    sidePlate(railGroup, [
      [-2.14, 0.072], [-0.52, 0.105], [-0.52, -0.018], [-2.06, -0.005],
      [-2.20, 0.022], [-2.20, 0.058],
    ], 0.030, 0.006, ink, s * 0.092, 0, 0.02, 0, 0, 0, 0.48)
    sidePlate(railGroup, [
      [-1.98, 0.068], [-0.62, 0.095], [-0.62, 0.015], [-1.92, 0.024],
    ], 0.020, 0.005, ceramic, s * 0.114, 0, 0.02, 0, 0, 0, 0.68)
    glowPart(railGroup, new T.BoxGeometry(0.018, 1.58, 0.034), magenta, s * 0.062, -1.28, 0.04)
    // Swept aerodynamic side stabilizer winglet
    flatPlate(railGroup, (s > 0 ? [[0.09, -0.44], [0.29, -0.74], [0.28, -0.84], [0.09, -0.68]] : [[-0.09, -0.68], [-0.28, -0.84], [-0.29, -0.74], [-0.09, -0.44]]), 0.020, 0.005, gunmetal, 0, 0, 0.02, 0, s * -0.18, 0)
    // Folded twin bipod legs tucked neatly beneath forend
    part(railGroup, new T.CylinderGeometry(0.014, 0.016, 0.46, 8), steel, s * 0.075, -0.78, -0.055, 0, 0, s * 0.08)
    // Arched external HV power conduit feeding capacitor block to rail base
    conduit(railGroup, [[s * 0.072, -0.18, -0.14], [s * 0.125, -0.38, -0.08], [s * 0.095, -0.62, 0.02]], 0.014, darkMetal)
  }
  // 7 glowing alternating cyan/magenta electromagnetic capacitor bridge fins
  for (let i = 0; i < 7; i++) {
    const yy = -0.66 - i * 0.23
    part(railGroup, new T.BoxGeometry(0.155, 0.026, 0.072), darkMetal, 0, yy, 0.04)
    glowPart(railGroup, new T.BoxGeometry(0.132, 0.022, 0.048), i % 2 ? cyan : magenta, 0, yy - 0.015, 0.04)
  }
  pistolGrip(railGroup, 0.10, -0.048, 0.28, ink, ceramicDim)
  foreGrip(railGroup, -0.34, -0.05, ink, magenta)
  // High-voltage armored capacitor magazine
  const railMag = new T.Group(); railMag.position.set(0, -0.18, -0.17)
  part(railMag, new RoundedBoxGeometry(0.108, 0.25, 0.25, 2, 0.014), ink, 0, 0, 0, 0, 0, 0, 0.48)
  part(railMag, new T.BoxGeometry(0.118, 0.04, 0.22), gunmetal, 0, -0.07, 0)
  glowPart(railMag, new T.BoxGeometry(0.114, 0.15, 0.068), magenta, 0, 0.01, -0.045)
  railGroup.add(railMag)
  const railMuzzle = new T.Object3D(); railMuzzle.position.set(0, -2.22, 0.04); railGroup.add(railMuzzle)
  const railGrip = new T.Object3D(); railGrip.position.set(0, 0.12, -0.09); railGroup.add(railGrip)
  const railForegrip = new T.Object3D(); railForegrip.position.set(0, -0.34, -0.09); railGroup.add(railForegrip)
  const railBreech = new T.Object3D(); railBreech.position.set(-0.09, -0.24, 0.06); railGroup.add(railBreech)
  railGroup.visible = false
  gunPivot.add(railGroup)

  // =========================================================================
  // 4. VULCAN MINIGUN — 6-Barrel Spinning Rotary Autocannon + Chainsaw Handle
  // =========================================================================
  const vulcanGroup = new T.Group()
  // Heavy cylindrical-octagonal motor drive housing + chamfered gold cowling
  loftY(vulcanGroup, [
    { y: -0.60, pts: octPts(0.125, 0.125, 0.36, 0.03) },
    { y: -0.26, pts: octPts(0.145, 0.145, 0.32, 0.03) },
    { y: 0.16, pts: octPts(0.12, 0.125, 0.32, 0.03) },
  ], gunmetal, 0, 0, 0, 0.54)
  loftY(vulcanGroup, [
    { y: -0.58, pts: octPts(0.142, 0.105, 0.34, 0.08) },
    { y: -0.22, pts: octPts(0.152, 0.11, 0.34, 0.08) },
  ], gold, 0, 0, 0, 0.65)
  // Radiator fins & side brass ammo feed chute from drum to breech!
  for (const s of [-1, 1]) coolingVents(vulcanGroup, s * 0.148, -0.52, -0.10, 0.015, 5, amber, ink)
  conduit(vulcanGroup, [[-0.13, -0.20, -0.10], [-0.175, -0.20, -0.02], [-0.13, -0.22, 0.03]], 0.030, goldDark)
  conduit(vulcanGroup, [[0.12, -0.20, -0.10], [0.165, -0.32, -0.04], [0.125, -0.50, 0.02]], 0.015, ink)
  // Iconic sculpted top chainsaw carry-handle + twin angled struts
  part(vulcanGroup, new T.CylinderGeometry(0.022, 0.022, 0.28, 10), ink, 0, -0.24, 0.285, 0, 0, PI / 2)
  for (const s of [-1, 1]) {
    sidePlate(vulcanGroup, [[-0.36, 0.14], [-0.18, 0.14], [-0.20, 0.295], [-0.29, 0.295]], 0.026, 0.005, ink, s * 0.115, 0, 0)
  }
  part(vulcanGroup, new RoundedBoxGeometry(0.165, 0.30, 0.18, 2, 0.018), darkMetal, 0, 0.26, 0.01)
  part(vulcanGroup, new RoundedBoxGeometry(0.14, 0.065, 0.20, 1, 0.008), ink, 0, 0.42, 0.01)
  // Precision 6-barrel spinning rotary cluster with scalloped clamp collars & heated tips!
  const vulcanRotor = new T.Group(); vulcanRotor.position.set(0, -1.08, 0.03)
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * PI * 2
    const bx = Math.cos(a) * 0.09, bz = Math.sin(a) * 0.09
    lathe(vulcanRotor, [[0.025, -0.60], [0.026, 0.56], [0.022, 0.60]], 8, steel, bx, 0, bz, 0, 0, 0, 0.62)
    part(vulcanRotor, new T.CylinderGeometry(0.014, 0.014, 0.02, 6), 0x090b10, bx, -0.605, bz)
    if (b % 2 === 0) glowPart(vulcanRotor, new T.CylinderGeometry(0.029, 0.029, 0.22, 8), amber, bx, -0.44, bz, 0, 0, 0, true, 0.65)
  }
  // Central drive shaft + 3 chamfered rotor clamp disks
  part(vulcanRotor, new T.CylinderGeometry(0.042, 0.042, 1.18, 10), ink, 0, 0, 0)
  for (const [dy, hex] of [[-0.48, ink], [-0.04, gold], [0.36, ink]]) {
    part(vulcanRotor, new T.CylinderGeometry(0.132, 0.132, 0.075, 12), hex, 0, dy, 0, 0, 0, 0, 0.58)
  }
  vulcanGroup.add(vulcanRotor)
  pistolGrip(vulcanGroup, 0.10, -0.06, 0.26, ink, goldDark)
  foreGrip(vulcanGroup, -0.34, -0.07, ink, gold)
  // Massive dual-flanged underslung golden ammo drum with glowing view window
  const vulcanMag = new T.Group(); vulcanMag.position.set(0, -0.20, -0.23)
  part(vulcanMag, new T.CylinderGeometry(0.175, 0.175, 0.26, 16), ink, 0, 0, 0, 0, 0, PI / 2, 0.48)
  part(vulcanMag, new T.CylinderGeometry(0.138, 0.138, 0.29, 14), gold, 0, 0, 0, 0, 0, PI / 2, 0.65)
  part(vulcanMag, new T.CylinderGeometry(0.055, 0.055, 0.31, 10), darkMetal, 0, 0, 0, 0, 0, PI / 2)
  glowPart(vulcanMag, new T.BoxGeometry(0.16, 0.065, 0.05), amber, 0, -0.148, 0.0)
  vulcanGroup.add(vulcanMag)
  const vulcanMuzzle = new T.Object3D(); vulcanMuzzle.position.set(0, -1.72, 0.03); vulcanGroup.add(vulcanMuzzle)
  const vulcanGrip = new T.Object3D(); vulcanGrip.position.set(0, 0.12, -0.10); vulcanGroup.add(vulcanGrip)
  const vulcanForegrip = new T.Object3D(); vulcanForegrip.position.set(0, -0.34, -0.11); vulcanGroup.add(vulcanForegrip)
  const vulcanBreech = new T.Object3D(); vulcanBreech.position.set(-0.15, -0.22, 0.06); vulcanGroup.add(vulcanBreech)
  vulcanGroup.visible = false
  gunPivot.add(vulcanGroup)

  // =========================================================================
  // 5. SOLARIS WING-CANNON — Royal White/Gold Swept-Wing Celestial Beam Buster
  // =========================================================================
  const solarGroup = new T.Group()
  // Sculpted royal fuselage + inlaid gold keel
  sidePlate(solarGroup, [
    [-0.78, 0.02], [-0.46, 0.14], [0.24, 0.135], [0.44, 0.08],
    [0.46, -0.05], [0.22, -0.06], [-0.52, -0.06], [-0.76, -0.01],
  ], 0.138, 0.018, ceramic, 0, 0, 0.02, 0, 0, 0, 0.65)
  sidePlate(solarGroup, [
    [-0.68, 0.05], [-0.38, 0.155], [0.06, 0.145], [0.0, 0.06], [-0.58, 0.04],
  ], 0.168, 0.012, gold, 0, 0, 0.02, 0, 0, 0, 0.68)
  // Winged crystalline dorsal collimator sight
  holoSight(solarGroup, -0.22, 0.21, 0.11, 0.10, 0.20, cyan)
  for (const s of [-1, 1]) {
    // 3 stepped overlapping swept angelic radiator airfoil blades flaring wide in ±X!
    const m = (pts) => (s > 0 ? pts : pts.slice().reverse().map(([x, y]) => [-x, y]))
    flatPlate(solarGroup, m([[0.06, -0.34], [0.46, -0.68], [0.54, -0.84], [0.10, -0.78]]), 0.024, 0.006, ceramic, 0, 0, 0.048, 0, s * -0.06, 0, 0.68)
    flatPlate(solarGroup, m([[0.08, -0.58], [0.44, -0.96], [0.48, -1.10], [0.11, -1.00]]), 0.020, 0.005, gold, 0, 0, 0.040, 0, s * -0.08, 0, 0.70)
    flatPlate(solarGroup, m([[0.09, -0.82], [0.36, -1.18], [0.38, -1.28], [0.11, -1.18]]), 0.016, 0.004, ceramic, 0, 0, 0.032, 0, s * -0.10, 0, 0.68)
    // Swept glowing plasma wing-rails flanking open central accelerator channel
    glowPart(solarGroup, new T.BoxGeometry(0.026, 1.06, 0.044), cyan, s * 0.088, -1.06, 0.04)
    part(solarGroup, new T.BoxGeometry(0.032, 0.96, 0.024), gold, s * 0.112, -1.04, 0.04)
  }
  // Central glowing accelerator core rod + 3 beveled concentric focusing halo collars
  glowPart(solarGroup, new T.CylinderGeometry(0.022, 0.030, 0.95, 10), 0xffffff, 0, -1.10, 0.04)
  for (let i = 0; i < 3; i++) {
    const ry = -0.82 - i * 0.32
    const rad = 0.145 - i * 0.018
    part(solarGroup, new T.TorusGeometry(rad * 1.12, 0.014, 6, 16).rotateX(PI / 2), gold, 0, ry, 0.04)
    glowPart(solarGroup, new T.TorusGeometry(rad, 0.016, 6, 16).rotateX(PI / 2), i === 1 ? gold : cyan, 0, ry, 0.04)
  }
  part(solarGroup, new RoundedBoxGeometry(0.11, 0.06, 0.19, 1, 0.01), gold, 0, 0.45, 0.01)
  pistolGrip(solarGroup, 0.10, -0.055, 0.28, ink, goldDark)
  foreGrip(solarGroup, -0.34, -0.06, ceramicDim, gold)
  // Cylindrical fluted solar plasma core magazine
  const solarMag = new T.Group(); solarMag.position.set(0, -0.20, -0.17)
  part(solarMag, new T.CylinderGeometry(0.095, 0.095, 0.055, 12), gold, 0, 0, 0.10, PI / 2, 0, 0)
  part(solarMag, new T.CylinderGeometry(0.095, 0.095, 0.055, 12), gold, 0, 0, -0.10, PI / 2, 0, 0)
  glowPart(solarMag, new T.CylinderGeometry(0.072, 0.072, 0.18, 12), cyan, 0, 0, 0, PI / 2, 0, 0)
  for (let k = 0; k < 4; k++) {
    const a = k * PI / 2
    part(solarMag, new T.BoxGeometry(0.018, 0.018, 0.22), gold, Math.cos(a) * 0.088, Math.sin(a) * 0.088, 0)
  }
  solarGroup.add(solarMag)
  const solarMuzzle = new T.Object3D(); solarMuzzle.position.set(0, -1.66, 0.04); solarGroup.add(solarMuzzle)
  const solarGrip = new T.Object3D(); solarGrip.position.set(0, 0.12, -0.09); solarGroup.add(solarGrip)
  const solarForegrip = new T.Object3D(); solarForegrip.position.set(0, -0.34, -0.10); solarGroup.add(solarForegrip)
  const solarBreech = new T.Object3D(); solarBreech.position.set(-0.11, -0.22, 0.06); solarGroup.add(solarBreech)
  solarGroup.visible = false
  gunPivot.add(solarGroup)

  // =========================================================================
  // 6. SINGULARITY GRAVITY CANNON — Obsidian Tuning-Fork + 3 Gyro Rings
  // =========================================================================
  const singGroup = new T.Group()
  // Faceted alien monolith receiver + layered obsidian carapace
  sidePlate(singGroup, [
    [-0.58, 0.04], [-0.36, 0.155], [0.22, 0.145], [0.42, 0.07],
    [0.40, -0.06], [0.16, -0.07], [-0.46, -0.06],
  ], 0.155, 0.02, obsidian, 0, 0, 0.02, 0, 0, 0, 0.45)
  sidePlate(singGroup, [
    [-0.42, 0.05], [-0.18, 0.14], [0.16, 0.11], [0.06, 0.0], [-0.38, 0.0],
  ], 0.195, 0.014, obsMid, 0, 0, 0.03, 0, 0, 0, 0.55)
  // Angled crystalline prism sight
  sidePlate(singGroup, [[-0.28, 0.14], [-0.08, 0.14], [-0.14, 0.24], [-0.26, 0.22]], 0.06, 0.008, ink, 0, 0, 0.02)
  glowPart(singGroup, new T.OctahedronGeometry(0.034, 0), violet, 0, -0.20, 0.20)
  // Curved obsidian tuning-fork prongs + glowing violet veins + plasma conduits
  for (const s of [-1, 1]) {
    sidePlate(singGroup, [
      [-1.56, 0.085], [-1.32, 0.125], [-0.52, 0.095],
      [-0.52, -0.025], [-1.32, -0.01], [-1.62, 0.042],
    ], 0.046, 0.01, obsidian, s * 0.185, 0, 0.02, 0, 0, s * -0.09, 0.45)
    glowPart(singGroup, new T.BoxGeometry(0.024, 1.04, 0.042), violet, s * 0.148, -1.04, 0.04, 0, 0, s * -0.09)
    conduit(singGroup, [[s * 0.095, -0.10, -0.10], [s * 0.21, -0.34, -0.04], [s * 0.19, -0.68, 0.04]], 0.015, violet, true)
    // Outer angular claw fin near prong tip
    sidePlate(singGroup, [[-1.60, 0.05], [-1.22, 0.14], [-1.12, 0.07], [-1.42, 0.02]], 0.024, 0.006, obsMid, s * 0.225, 0, 0.03, 0, 0, s * -0.14)
  }
  // 3 Spinning Gyroscope Containment Rings + Suspended Black-Hole Core (tilted into vivid 3D gimbal!)
  const singRing1 = glowPart(singGroup, new T.TorusGeometry(0.205, 0.022, 6, 20), violet, 0, -1.20, 0.04, 0.55, 0.45, 0)
  const singRing2 = glowPart(singGroup, new T.TorusGeometry(0.148, 0.018, 6, 18), cyan, 0, -1.20, 0.04, 0.15, 1.15, 0.55)
  const singRing3 = glowPart(singGroup, new T.TorusGeometry(0.265, 0.016, 6, 20), magenta, 0, -1.20, 0.04, 1.1, -0.45, 0.45)
  const singCore = glowPart(singGroup, new T.OctahedronGeometry(0.082, 0), 0x0d041a, 0, -1.20, 0.04)
  glowPart(singGroup, new T.SphereGeometry(0.096, 10, 8), violet, 0, -1.20, 0.04, 0, 0, 0, true, 0.45)
  pistolGrip(singGroup, 0.10, -0.055, 0.28, obsidian, obsMid)
  foreGrip(singGroup, -0.34, -0.06, obsidian, violet)
  const singMag = new T.Group(); singMag.position.set(0, -0.18, -0.17)
  part(singMag, new RoundedBoxGeometry(0.115, 0.22, 0.24, 2, 0.015), obsidian, 0, 0, 0, 0, 0, 0, 0.45)
  glowPart(singMag, new T.CylinderGeometry(0.068, 0.068, 0.21, 10), violet, 0, 0, -0.01)
  singGroup.add(singMag)
  const singMuzzle = new T.Object3D(); singMuzzle.position.set(0, -1.64, 0.04); singGroup.add(singMuzzle)
  const singGrip = new T.Object3D(); singGrip.position.set(0, 0.12, -0.09); singGroup.add(singGrip)
  const singForegrip = new T.Object3D(); singForegrip.position.set(0, -0.34, -0.10); singGroup.add(singForegrip)
  const singBreech = new T.Object3D(); singBreech.position.set(-0.11, -0.22, 0.06); singGroup.add(singBreech)
  singGroup.visible = false
  gunPivot.add(singGroup)

  // =========================================================================
  // 7. TEMPEST 3-BURST PULSE RIFLE — Triple-Barrel Precision Marksman Carbine
  // =========================================================================
  const burstGroup = new T.Group()
  sidePlate(burstGroup, [
    [-0.64, 0.01], [-0.46, 0.115], [0.22, 0.115], [0.28, 0.07],
    [0.24, -0.045], [-0.56, -0.048],
  ], 0.118, 0.014, ceramic, 0, 0, 0.02, 0, 0, 0, 0.64)
  sidePlate(burstGroup, [
    [-0.62, 0.035], [-0.40, 0.105], [0.10, 0.105], [0.06, 0.02], [-0.58, 0.01],
  ], 0.146, 0.01, gunmetal, 0, 0, 0.02, 0, 0, 0, 0.56)
  // Skeletonized lightweight precision folding stock
  sideFrame(burstGroup,
    [[0.22, 0.09], [0.49, 0.08], [0.51, -0.06], [0.22, -0.035]],
    [[0.27, 0.055], [0.44, 0.048], [0.45, -0.028], [0.27, -0.008]],
    0.075, 0.008, gunmetal, 0, 0, 0.01)
  part(burstGroup, new RoundedBoxGeometry(0.095, 0.05, 0.18, 1, 0.008), ink, 0, 0.51, 0.01)
  // Top Picatinny rail + holographic magnifier optic
  rail(burstGroup, -0.60, 0.20, 0.138, 0.056)
  holoSight(burstGroup, -0.24, 0.195, 0.094, 0.088, 0.16, cyan)
  part(burstGroup, new T.CylinderGeometry(0.034, 0.036, 0.14, 10), gunmetal, 0, 0.0, 0.195)
  // Triangular triple-barrel array + magnetic stabilizer collars + tri-port brake
  for (const [bx, bz] of [[0, 0.082], [-0.055, -0.008], [0.055, -0.008]]) {
    lathe(burstGroup, [[0.027, -0.52], [0.026, -1.52], [0.032, -1.55], [0.024, -1.60]], 10, steel, bx, 0, bz, 0, 0, 0, 0.64)
    part(burstGroup, new T.CylinderGeometry(0.014, 0.014, 0.02, 6), 0x090b10, bx, -1.605, bz)
  }
  for (const ry of [-0.78, -1.12, -1.44]) {
    crossExtrude(burstGroup, octPts(0.082, 0.074, 0.34, 0.022), 0.058, 0.006, ink, 0, ry, 0, 0.48)
    glowPart(burstGroup, new T.BoxGeometry(0.142, 0.018, 0.032), cyan, 0, ry, 0.092)
  }
  for (const s of [-1, 1]) coolingVents(burstGroup, s * 0.076, -0.56, -0.24, 0.05, 4, cyan, darkMetal)
  // Side tactical laser-designator box
  part(burstGroup, new RoundedBoxGeometry(0.055, 0.16, 0.058, 1, 0.008), ink, 0.085, -0.52, 0.04)
  glowPart(burstGroup, new T.CylinderGeometry(0.013, 0.013, 0.015, 8), cyan, 0.088, -0.605, 0.04)
  pistolGrip(burstGroup, 0.12, -0.045, 0.28, ink, ceramicDim)
  foreGrip(burstGroup, -0.34, -0.05, ink, cyan)
  const burstMag = new T.Group(); burstMag.position.set(0, -0.18, -0.15)
  sidePlate(burstMag, [[-0.06, 0.12], [0.06, 0.12], [0.082, -0.10], [-0.04, -0.10]], 0.064, 0.008, ink, 0, 0, 0, 0, 0, 0, 0.48)
  glowPart(burstMag, new T.BoxGeometry(0.078, 0.036, 0.17), cyan, 0, 0.02, 0)
  burstGroup.add(burstMag)
  const burstMuzzle = new T.Object3D(); burstMuzzle.position.set(0, -1.64, 0.04); burstGroup.add(burstMuzzle)
  const burstGrip = new T.Object3D(); burstGrip.position.set(0, 0.12, -0.08); burstGroup.add(burstGrip)
  const burstForegrip = new T.Object3D(); burstForegrip.position.set(0, -0.34, -0.09); burstGroup.add(burstForegrip)
  const burstBreech = new T.Object3D(); burstBreech.position.set(-0.09, -0.22, 0.05); burstGroup.add(burstBreech)
  burstGroup.visible = false
  gunPivot.add(burstGroup)

  // =========================================================================
  // 8. AEGIS GAUSS ANTI-ARMOR CANNON — Heavy Dual-Coil Hypervelocity Sniper
  // =========================================================================
  const gaussGroup = new T.Group()
  // Massive industrial armored chassis + gold reinforced side skirts
  sidePlate(gaussGroup, [
    [-0.68, 0.02], [-0.52, 0.145], [0.24, 0.145], [0.54, 0.105],
    [0.58, -0.06], [0.24, -0.05], [-0.58, -0.07],
  ], 0.155, 0.018, ink, 0, 0, 0.02, 0, 0, 0, 0.48)
  sidePlate(gaussGroup, [
    [-0.56, 0.04], [-0.36, 0.125], [0.08, 0.125], [0.16, 0.03], [-0.52, 0.01],
  ], 0.195, 0.014, gold, 0, 0, 0.02, 0, 0, 0, 0.66)
  // Low-profile wide thermal optic on top rail
  rail(gaussGroup, -0.62, 0.16, 0.165, 0.072)
  opticScope(gaussGroup, -0.18, 0.225, 0.48, 0.050, violet, true)
  // Heavy stepped fluted barrel + parallel side damper rods + top structural spine
  lathe(gaussGroup, [
    [0.072, -0.50], [0.068, -1.04], [0.074, -1.06], [0.062, -1.16], [0.062, -1.94],
  ], 12, gunmetal, 0, 0, 0.04, 0, 0, 0, 0.56)
  part(gaussGroup, new RoundedBoxGeometry(0.064, 1.38, 0.036, 1, 0.006), darkMetal, 0, -1.24, 0.132, 0, 0, 0, 0.48)
  for (const s of [-1, 1]) {
    part(gaussGroup, new T.CylinderGeometry(0.016, 0.016, 1.38, 8), chrome, s * 0.108, -1.24, 0.04)
    conduit(gaussGroup, [[s * 0.105, -0.10, -0.12], [s * 0.155, -0.34, -0.02], [s * 0.12, -0.64, 0.06]], 0.015, darkMetal)
  }
  // 4 multi-part electromagnetic induction coil yokes (beveled yoke + insulator + glowing torus!)
  for (let ci = 0; ci < 4; ci++) {
    const cy = -0.78 - ci * 0.26
    crossExtrude(gaussGroup, octPts(0.115, 0.105, 0.34, 0.04), 0.072, 0.008, steel, 0, cy, 0, 0.64)
    part(gaussGroup, new T.CylinderGeometry(0.078, 0.078, 0.10, 12), darkMetal, 0, cy, 0.04)
    glowPart(gaussGroup, new T.TorusGeometry(0.095, 0.016, 6, 16), ci % 2 === 0 ? violet : gold, 0, cy, 0.04, PI / 2, 0, 0)
  }
  // Heavy twin-baffle anti-armor muzzle brake
  muzzleBrake(gaussGroup, -2.04, 0.04, 0.145, 0.17, 0.24, ink, gold, 0.046)
  part(gaussGroup, new RoundedBoxGeometry(0.14, 0.065, 0.22, 1, 0.01), ink, 0, 0.56, 0.0)
  pistolGrip(gaussGroup, 0.12, -0.055, 0.28, ink, goldDark)
  foreGrip(gaussGroup, -0.36, -0.06, ink, violet)
  // High-density recessed violet capacitor magazine
  const gaussMag = new T.Group(); gaussMag.position.set(0, -0.16, -0.17)
  part(gaussMag, new RoundedBoxGeometry(0.118, 0.21, 0.25, 2, 0.014), ink, 0, 0, 0, 0, 0, 0, 0.48)
  part(gaussMag, new T.BoxGeometry(0.128, 0.036, 0.22), gold, 0, -0.06, 0)
  glowPart(gaussMag, new T.BoxGeometry(0.122, 0.09, 0.18), violet, 0, 0.02, -0.02)
  gaussGroup.add(gaussMag)
  const gaussMuzzle = new T.Object3D(); gaussMuzzle.position.set(0, -2.18, 0.04); gaussGroup.add(gaussMuzzle)
  const gaussGrip = new T.Object3D(); gaussGrip.position.set(0, 0.12, -0.09); gaussGroup.add(gaussGrip)
  const gaussForegrip = new T.Object3D(); gaussForegrip.position.set(0, -0.36, -0.10); gaussGroup.add(gaussForegrip)
  const gaussBreech = new T.Object3D(); gaussBreech.position.set(-0.11, -0.24, 0.06); gaussGroup.add(gaussBreech)
  gaussGroup.visible = false
  gunPivot.add(gaussGroup)

  const models = {
    pulse: { group: pulseGroup, mag: pulseMag, magBase: pulseMag.position.clone(), muzzle: pulseMuzzle, grip: pulseGrip, foregrip: pulseForegrip, breech: pulseBreech, flashCol: 0x4ef6ff },
    scatter: { group: scatterGroup, mag: scatterMag, magBase: scatterMag.position.clone(), muzzle: scatterMuzzle, grip: scatterGrip, foregrip: scatterForegrip, breech: scatterBreech, flashCol: 0xffa426 },
    railgun: { group: railGroup, mag: railMag, magBase: railMag.position.clone(), muzzle: railMuzzle, grip: railGrip, foregrip: railForegrip, breech: railBreech, flashCol: 0xff3b94 },
    vulcan: { group: vulcanGroup, mag: vulcanMag, magBase: vulcanMag.position.clone(), muzzle: vulcanMuzzle, grip: vulcanGrip, foregrip: vulcanForegrip, breech: vulcanBreech, flashCol: 0xffc630 },
    solaris: { group: solarGroup, mag: solarMag, magBase: solarMag.position.clone(), muzzle: solarMuzzle, grip: solarGrip, foregrip: solarForegrip, breech: solarBreech, flashCol: 0x62fff4 },
    singularity: { group: singGroup, mag: singMag, magBase: singMag.position.clone(), muzzle: singMuzzle, grip: singGrip, foregrip: singForegrip, breech: singBreech, flashCol: 0xb85cff },
    burst_rifle: { group: burstGroup, mag: burstMag, magBase: burstMag.position.clone(), muzzle: burstMuzzle, grip: burstGrip, foregrip: burstForegrip, breech: burstBreech, flashCol: 0x3ef4ff },
    gauss_cannon: { group: gaussGroup, mag: gaussMag, magBase: gaussMag.position.clone(), muzzle: gaussMuzzle, grip: gaussGrip, foregrip: gaussForegrip, breech: gaussBreech, flashCol: 0xd874ff },
  }
  pulseMuzzle.add(muzzleFlash)

  // Sculpted Shoulder 6-Tube Micro-Missile Pod (with armored pylon, recessed tubes & exhaust vents)
  const missilePod = new T.Group()
  missilePod.position.set(0.56, 1.06, 0.22)
  missilePod.rotation.set(-0.22, -0.08, -0.14)
  hero.add(missilePod)
  // Mounting pylon arm anchoring pod cleanly onto shoulder
  part(missilePod, new RoundedBoxGeometry(0.11, 0.26, 0.16, 1, 0.01), ink, -0.16, -0.14, 0.08, 0, 0, 0.35, 0.45)
  part(missilePod, new RoundedBoxGeometry(0.32, 0.24, 0.44, 2, 0.02), gunmetal, 0, 0, 0, 0, 0, 0, 0.56)
  part(missilePod, new RoundedBoxGeometry(0.34, 0.065, 0.38, 1, 0.014), ceramic, 0, 0.115, 0.01, 0, 0, 0, 0.68)
  part(missilePod, new T.BoxGeometry(0.044, 0.22, 0.14), amber, 0.162, 0, -0.08)
  part(missilePod, new T.BoxGeometry(0.044, 0.055, 0.22), ink, 0.162, 0.02, 0.09)
  // Recessed dark tube wells + protruding painted missile warheads
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const mx = (col - 1) * 0.088, my = (row - 0.5) * 0.088
      part(missilePod, new T.CylinderGeometry(0.036, 0.036, 0.03, 10), 0x0b0e16, mx, my, -0.215, PI / 2, 0, 0, 0.2)
      part(missilePod, new T.ConeGeometry(0.028, 0.085, 8), amber, mx, my, -0.248, -PI / 2, 0, 0, 0.72)
      part(missilePod, new T.CylinderGeometry(0.026, 0.030, 0.022, 8), 0x0b0e16, mx, my, 0.222, PI / 2, 0, 0, 0.25)
    }
  }
  const missileOrigin = new T.Object3D(); missileOrigin.position.set(0, 0.04, -0.32); missilePod.add(missileOrigin)

  let activeId = 'pulse', activeMode = 'gun', recoilAmt = 0, flashTimer = 0, podKick = 0, rotorSpeed = 0

  function setWeapon(id) {
    if (!models[id]) return
    activeId = id
    for (const [k, m] of Object.entries(models)) m.group.visible = k === id
    models[id].muzzle.add(muzzleFlash)
    flashMatOuter.color.setHex(models[id].flashCol)
  }

  function setMode(mode) {
    if (mode === activeMode) return
    activeMode = mode
    if (mode === 'blade') {
      gunPivot.rotation.order = 'XYZ'
      gunPivot.position.set(-0.28, 0.70, 0.48)
      gunPivot.rotation.set(0.18, 0.26, -2.42)
      gunPivot.scale.setScalar(1.12)
      muzzleFlash.visible = false
    } else {
      gunPivot.rotation.order = 'YXZ'
      gunPivot.position.set(0.42, 0.60, -0.54)
      gunPivot.rotation.set(-PI / 2, PI + 0.54, 0.08)
      gunPivot.scale.setScalar(1.42)
    }
  }

  function setPose({ load = 0, fire = 0, kick = 0, aim = 0, pitchComp = 0, bank = 0 } = {}) {
    if (activeMode !== 'gun') return
    gunPivot.rotation.order = 'YXZ'
    const rx = -PI / 2 - pitchComp + 0.08 - recoilAmt * (0.34 - 0.12 * aim) - kick * (0.12 - 0.04 * aim) - load * 0.22
    const ry = PI + 0.66 - aim * 0.08 + load * 0.30 - bank * 0.10
    const rz = 0.10 - aim * 0.05 + load * 0.62 + recoilAmt * 0.10
    gunPivot.position.set(
      0.58 + aim * 0.06 + fire * 0.02 - load * 0.16,
      0.72 + aim * 0.06 + fire * 0.02 + load * 0.04 - recoilAmt * 0.04,
      -0.68 - aim * 0.08 - fire * 0.04 + recoilAmt * (0.36 - 0.12 * aim) + kick * 0.06
    )
    gunPivot.rotation.set(rx, ry, rz)
    gunPivot.scale.setScalar(1.54)
    gunPivot.updateMatrix()
  }

  function triggerRecoil(strength = 1) {
    recoilAmt = Math.min(0.24, recoilAmt + 0.12 * strength)
    if (activeId === 'vulcan') rotorSpeed = 34
    flashTimer = 0.065
    muzzleFlash.visible = activeMode === 'gun'
    muzzleFlash.rotation.y = Math.random() * PI * 2
    const s = 0.85 + strength * 0.45
    muzzleFlash.scale.set(s, s * (0.9 + Math.random() * 0.35), s)
  }

  function triggerMissileKick() { podKick = 0.20 }
  function getMuzzleWorld(out = new T.Vector3()) { const m = models[activeId] || models.pulse; m.muzzle.updateWorldMatrix(true, false); return m.muzzle.getWorldPosition(out) }
  function getGripHero(out = new T.Vector3()) { const m = models[activeId] || models.pulse; return out.copy(m.grip.position).applyMatrix4(gunPivot.matrix) }
  function getForegripHero(out = new T.Vector3()) { const m = models[activeId] || models.pulse; return out.copy(m.foregrip.position).applyMatrix4(gunPivot.matrix) }
  function getMagHero(out = new T.Vector3()) { const m = models[activeId] || models.pulse; return out.copy(m.mag.position).applyMatrix4(gunPivot.matrix) }
  function getBreechWorld(out = new T.Vector3()) { const m = models[activeId] || models.pulse; m.breech.updateWorldMatrix(true, false); return m.breech.getWorldPosition(out) }
  function getMissileWorld(out = new T.Vector3()) { missileOrigin.updateWorldMatrix(true, false); return missileOrigin.getWorldPosition(out) }

  function update(dt, loading, reloadTime) {
    recoilAmt = Math.max(0, recoilAmt - dt * 1.55)
    podKick = Math.max(0, podKick - dt * 0.9)
    if (rotorSpeed > 0.05) { vulcanRotor.rotation.y += rotorSpeed * dt; rotorSpeed *= Math.exp(-3.2 * dt) }
    if (activeId === 'singularity') {
      singRing1.rotation.x += dt * 3.4; singRing1.rotation.y += dt * 2.1
      singRing2.rotation.y -= dt * 4.2; singRing2.rotation.z += dt * 2.8
      singRing3.rotation.x -= dt * 2.2; singRing3.rotation.z -= dt * 3.1
      singCore.rotation.y += dt * 5.0
    }
    if (flashTimer > 0) { flashTimer -= dt; if (flashTimer <= 0) muzzleFlash.visible = false }
    missilePod.position.z = 0.22 + podKick * 0.45
    const cur = models[activeId] || models.pulse
    if (activeMode === 'gun' && loading > 0 && reloadTime > 0) {
      const p = 1 - Math.max(0, Math.min(1, loading / reloadTime))
      const drop = p < 0.32 ? (p / 0.32) ** 2 * 0.42 : p < 0.68 ? 0.42 * (1 - (p - 0.32) / 0.36) : 0
      cur.mag.position.set(cur.magBase.x, cur.magBase.y, cur.magBase.z - drop)
      cur.mag.rotation.x = drop * 1.6
    } else {
      cur.mag.position.copy(cur.magBase); cur.mag.rotation.x = 0
    }
  }

  return {
    setWeapon, setMode, setPose, triggerRecoil, triggerMissileKick,
    getMuzzleWorld, getGripHero, getForegripHero, getMagHero, getBreechWorld, getMissileWorld, update,
  }
}
