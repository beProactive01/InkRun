import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// 6 Dramatically Distinct Cel-Shaded Mecha Weapons + True Two-Handed Grip Support + Left Forearm Buckler!
// 1. PULSE (Sleek Bullpup Carbine)      2. SCATTER (Wide Twin-Drum Hazard Flak Shotgun)
// 3. RAILGUN (2.8m Split-Rail Lance)    4. VULCAN (6-Barrel Spinning Minigun + Chainsaw Handle)
// 5. SOLARIS (Winged Gold Beam Buster)  6. SINGULARITY (Obsidian 3-Ring Black-Hole Cannon)
export function createMechaArsenal(elbows, hero, mat) {
  const gunPivot = new T.Group()
  gunPivot.rotation.order = 'YXZ'
  gunPivot.position.set(0.42, 0.60, -0.54)
  gunPivot.rotation.set(-Math.PI / 2, Math.PI + 0.54, 0.08)
  gunPivot.scale.setScalar(1.42)
  hero.add(gunPivot)

  const ink = 0x181d2b
  const gunmetal = 0x2c3648
  const steel = 0x627488
  const ceramic = 0xf2e9d8
  const hazard = 0xf06e1c
  const gold = 0xf2b628
  const amber = 0xffaa24
  const cyan = 0x3ef4ff
  const magenta = 0xff3490
  const violet = 0xb85cff

  function part(parent, geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo
    const n = g.attributes.position.count
    const col = new Float32Array(n * 3)
    const r = ((hex >> 16) & 255) / 255
    const gr = ((hex >> 8) & 255) / 255
    const b = (hex & 255) / 255
    for (let i = 0; i < col.length; i += 3) {
      col[i] = r; col[i + 1] = gr; col[i + 2] = b
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3))
    const m = new T.Mesh(g, mat)
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, rz)
    parent.add(m)
    return m
  }

  function glowPart(parent, geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: hex }))
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, rz)
    m.layers.set(1)
    parent.add(m)
    return m
  }

  // Articulated Mecha Gauntlets + Left Forearm Compact Energy Stabilizer Vane
  for (let i = 0; i < 2; i++) {
    if (!elbows?.[i]) continue
    const g = new T.Group()
    g.position.set(0, -0.58, 0)
    part(g, new RoundedBoxGeometry(0.155, 0.17, 0.165, 2, 0.022), ceramic, 0, 0.09, 0)
    glowPart(g, new T.BoxGeometry(0.162, 0.026, 0.172), cyan, 0, 0.015, 0)
    part(g, new RoundedBoxGeometry(0.135, 0.12, 0.15, 2, 0.02), ceramic, 0, -0.04, 0.01)
    part(g, new T.BoxGeometry(0.145, 0.036, 0.05), amber, 0, -0.055, 0.072)
    part(g, new RoundedBoxGeometry(0.125, 0.08, 0.11, 2, 0.016), ink, 0, -0.10, -0.03)
    if (i === 0) {
      part(g, new RoundedBoxGeometry(0.05, 0.38, 0.18, 2, 0.014), ceramic, 0.11, 0.16, 0.02, 0.06, 0, -0.12)
      glowPart(g, new T.BoxGeometry(0.022, 0.42, 0.046), cyan, 0.14, 0.17, 0.08)
    }
    elbows[i].add(g)
  }

  // 3D Star-Burst Additive Muzzle Flash (attached to active muzzle)
  const muzzleFlash = new T.Group()
  const flashMatOuter = new T.MeshBasicMaterial({ color: 0xffa826, transparent: true, opacity: 0.92, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
  const flashMatInner = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
  const flashConeGeo = new T.ConeGeometry(0.18, 0.95, 5); flashConeGeo.rotateX(Math.PI); flashConeGeo.translate(0, -0.45, 0)
  const flashCoreGeo = new T.ConeGeometry(0.10, 0.62, 5); flashCoreGeo.rotateX(Math.PI); flashCoreGeo.translate(0, -0.30, 0)
  const fOuter = new T.Mesh(flashConeGeo, flashMatOuter); fOuter.layers.set(1); muzzleFlash.add(fOuter)
  const fInner = new T.Mesh(flashCoreGeo, flashMatInner); fInner.layers.set(1); muzzleFlash.add(fInner)
  const petalGeo = new T.PlaneGeometry(0.55, 0.14)
  for (let i = 0; i < 3; i++) {
    const p = new T.Mesh(petalGeo, flashMatOuter)
    p.rotation.set(Math.PI / 2, 0, i * Math.PI / 3); p.position.y = -0.08; p.layers.set(1); muzzleFlash.add(p)
  }
  muzzleFlash.visible = false

  // =========================================================================
  // 1. PULSE CARBINE (ARC // PULSE) — Sleek White/Cyan Futuristic Bullpup Rifle
  // =========================================================================
  const pulseGroup = new T.Group()
  part(pulseGroup, new RoundedBoxGeometry(0.13, 0.86, 0.18, 2, 0.02), ceramic, 0, -0.22, 0.03)
  part(pulseGroup, new RoundedBoxGeometry(0.15, 0.36, 0.13, 2, 0.018), gunmetal, 0, -0.48, 0.05)
  // Top sleek carry-bridge holographic sight
  part(pulseGroup, new T.BoxGeometry(0.075, 0.56, 0.05), ink, 0, -0.20, 0.15)
  part(pulseGroup, new RoundedBoxGeometry(0.085, 0.18, 0.09, 2, 0.012), gunmetal, 0, -0.18, 0.20)
  glowPart(pulseGroup, new T.BoxGeometry(0.055, 0.02, 0.055), cyan, 0, -0.26, 0.20)
  for (const s of [-1, 1]) {
    glowPart(pulseGroup, new T.BoxGeometry(0.018, 0.58, 0.034), cyan, s * 0.078, -0.46, 0.04)
  }
  part(pulseGroup, new T.CylinderGeometry(0.034, 0.042, 0.72, 10), steel, 0, -0.82, 0.04)
  part(pulseGroup, new RoundedBoxGeometry(0.11, 0.18, 0.13, 2, 0.014), ink, 0, -1.16, 0.04)
  part(pulseGroup, new T.BoxGeometry(0.115, 0.032, 0.135), cyan, 0, -1.10, 0.04)
  part(pulseGroup, new T.BoxGeometry(0.07, 0.14, 0.11), ink, 0, -0.34, -0.09, -0.26, 0, 0)
  part(pulseGroup, new T.BoxGeometry(0.074, 0.18, 0.12), ink, 0, 0.10, -0.09, 0.32, 0, 0)
  part(pulseGroup, new RoundedBoxGeometry(0.11, 0.28, 0.17, 2, 0.016), ceramic, 0, 0.30, 0)
  const pulseMag = new T.Group(); pulseMag.position.set(0, -0.14, -0.16)
  part(pulseMag, new RoundedBoxGeometry(0.08, 0.14, 0.26, 2, 0.012), ink, 0, 0, 0, -0.2, 0, 0)
  glowPart(pulseMag, new T.BoxGeometry(0.088, 0.032, 0.14), cyan, 0, 0, -0.04)
  pulseGroup.add(pulseMag)
  const pulseMuzzle = new T.Object3D(); pulseMuzzle.position.set(0, -1.28, 0.04); pulseGroup.add(pulseMuzzle)
  const pulseGrip = new T.Object3D(); pulseGrip.position.set(0, 0.12, -0.09); pulseGroup.add(pulseGrip)
  const pulseForegrip = new T.Object3D(); pulseForegrip.position.set(0, -0.32, -0.09); pulseGroup.add(pulseForegrip)
  const pulseBreech = new T.Object3D(); pulseBreech.position.set(-0.09, -0.20, 0.06); pulseGroup.add(pulseBreech)
  gunPivot.add(pulseGroup)

  // =========================================================================
  // 2. FLAK SCATTER CANNON — Short, ULTRA-WIDE Hazard-Orange Twin-Drum Heavy Shotgun!
  // =========================================================================
  const scatterGroup = new T.Group()
  // Wide brutalist hazard-orange armored body + flared wide flak cowl
  part(scatterGroup, new RoundedBoxGeometry(0.30, 0.68, 0.24, 2, 0.022), gunmetal, 0, -0.24, 0.03)
  part(scatterGroup, new RoundedBoxGeometry(0.34, 0.44, 0.18, 2, 0.022), hazard, 0, -0.36, 0.08)
  part(scatterGroup, new T.BoxGeometry(0.36, 0.10, 0.08), gold, 0, -0.52, 0.14)
  // Twin huge wide-bore barrels + rectangular box flak muzzle brakes!
  for (const s of [-1, 1]) {
    part(scatterGroup, new T.CylinderGeometry(0.066, 0.072, 0.56, 10), ink, s * 0.095, -0.70, 0.04)
    part(scatterGroup, new RoundedBoxGeometry(0.14, 0.20, 0.15, 2, 0.015), steel, s * 0.095, -0.96, 0.04)
    glowPart(scatterGroup, new T.BoxGeometry(0.04, 0.34, 0.045), amber, s * 0.185, -0.44, 0.04)
  }
  part(scatterGroup, new RoundedBoxGeometry(0.13, 0.18, 0.12, 2, 0.015), hazard, 0, -0.36, -0.10) // chunky pump forend
  part(scatterGroup, new T.BoxGeometry(0.085, 0.18, 0.12), ink, 0, 0.10, -0.10, 0.34, 0, 0)
  part(scatterGroup, new RoundedBoxGeometry(0.20, 0.26, 0.20, 2, 0.018), gunmetal, 0, 0.26, 0)
  // Twin oversized side-saddle horizontal ammo drums!
  const scatterMag = new T.Group(); scatterMag.position.set(0, -0.18, -0.15)
  for (const s of [-1, 1]) {
    part(scatterMag, new T.CylinderGeometry(0.155, 0.155, 0.14, 14), ink, s * 0.17, 0, 0, 0, 0, Math.PI / 2)
    part(scatterMag, new T.CylinderGeometry(0.11, 0.11, 0.16, 12), hazard, s * 0.17, 0, 0, 0, 0, Math.PI / 2)
  }
  scatterGroup.add(scatterMag)
  const scatterMuzzle = new T.Object3D(); scatterMuzzle.position.set(0, -1.08, 0.04); scatterGroup.add(scatterMuzzle)
  const scatterGrip = new T.Object3D(); scatterGrip.position.set(0, 0.12, -0.10); scatterGroup.add(scatterGrip)
  const scatterForegrip = new T.Object3D(); scatterForegrip.position.set(0, -0.34, -0.10); scatterGroup.add(scatterForegrip)
  const scatterBreech = new T.Object3D(); scatterBreech.position.set(-0.18, -0.22, 0.06); scatterGroup.add(scatterBreech)
  scatterGroup.visible = false
  gunPivot.add(scatterGroup)

  // =========================================================================
  // 3. LANCE RAILGUN — 2.8m Ultra-Long Split-Rail Anti-Materiel Sniper Lance!
  // =========================================================================
  const railGroup = new T.Group()
  part(railGroup, new RoundedBoxGeometry(0.14, 0.94, 0.18, 2, 0.018), ink, 0, -0.24, 0.03)
  part(railGroup, new RoundedBoxGeometry(0.16, 0.48, 0.13, 2, 0.018), ceramic, 0, -0.18, 0.08)
  // Huge top sniper scope + folded side stabilizer fins
  part(railGroup, new T.CylinderGeometry(0.052, 0.046, 0.62, 12), gunmetal, 0, -0.26, 0.21)
  glowPart(railGroup, new T.CylinderGeometry(0.038, 0.038, 0.04, 12), magenta, 0, -0.56, 0.21)
  for (const s of [-1, 1]) {
    // Ultra-long twin parallel open electromagnetic rails (stretches to y = -2.18!)
    part(railGroup, new T.BoxGeometry(0.034, 1.72, 0.095), ink, s * 0.095, -1.26, 0.04)
    part(railGroup, new T.BoxGeometry(0.024, 1.56, 0.036), ceramic, s * 0.116, -1.26, 0.04)
    glowPart(railGroup, new T.BoxGeometry(0.022, 1.62, 0.042), magenta, s * 0.064, -1.26, 0.04)
    // Side stabilizer winglet
    part(railGroup, new T.BoxGeometry(0.24, 0.26, 0.03), gunmetal, s * 0.18, -0.56, 0.02, 0, 0, s * -0.25)
  }
  // 6 glowing cyan-magenta capacitor bridges arcing across the open rail channel!
  for (let i = 0; i < 6; i++) {
    glowPart(railGroup, new T.BoxGeometry(0.16, 0.03, 0.055), i % 2 ? cyan : magenta, 0, -0.66 - i * 0.26, 0.04)
  }
  part(railGroup, new T.BoxGeometry(0.07, 0.16, 0.10), ink, 0, -0.34, -0.09, -0.25, 0, 0)
  part(railGroup, new T.BoxGeometry(0.076, 0.18, 0.11), ink, 0, 0.10, -0.09, 0.34, 0, 0)
  part(railGroup, new RoundedBoxGeometry(0.12, 0.42, 0.17, 2, 0.015), ceramic, 0, 0.36, 0)
  const railMag = new T.Group(); railMag.position.set(0, -0.18, -0.17)
  part(railMag, new RoundedBoxGeometry(0.10, 0.24, 0.26, 2, 0.014), ink, 0, 0, 0)
  glowPart(railMag, new T.BoxGeometry(0.11, 0.16, 0.08), magenta, 0, 0, -0.05)
  railGroup.add(railMag)
  const railMuzzle = new T.Object3D(); railMuzzle.position.set(0, -2.18, 0.04); railGroup.add(railMuzzle)
  const railGrip = new T.Object3D(); railGrip.position.set(0, 0.12, -0.09); railGroup.add(railGrip)
  const railForegrip = new T.Object3D(); railForegrip.position.set(0, -0.34, -0.09); railGroup.add(railForegrip)
  const railBreech = new T.Object3D(); railBreech.position.set(-0.09, -0.24, 0.06); railGroup.add(railBreech)
  railGroup.visible = false
  gunPivot.add(railGroup)

  // =========================================================================
  // 4. VULCAN MINIGUN — Huge 6-Barrel Spinning Gatling + Top Chainsaw Handle!
  // =========================================================================
  const vulcanGroup = new T.Group()
  part(vulcanGroup, new RoundedBoxGeometry(0.24, 0.66, 0.24, 2, 0.022), gunmetal, 0, -0.22, 0.02)
  part(vulcanGroup, new RoundedBoxGeometry(0.27, 0.34, 0.16, 2, 0.02), gold, 0, -0.44, 0.07)
  // Iconic Top Chainsaw Carry-Handle Bar!
  part(vulcanGroup, new T.BoxGeometry(0.22, 0.04, 0.04), ink, 0, -0.26, 0.26)
  for (const s of [-1, 1]) {
    part(vulcanGroup, new T.BoxGeometry(0.036, 0.04, 0.16), ink, s * 0.11, -0.26, 0.18)
  }
  // Massive 6-Barrel Spinning Gatling Rotor!
  const vulcanRotor = new T.Group(); vulcanRotor.position.set(0, -1.05, 0.03)
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2
    const bx = Math.cos(a) * 0.088, bz = Math.sin(a) * 0.088
    part(vulcanRotor, new T.CylinderGeometry(0.022, 0.024, 1.18, 8), steel, bx, 0, bz)
    if (b % 2 === 0) glowPart(vulcanRotor, new T.BoxGeometry(0.022, 0.22, 0.022), amber, bx * 1.12, -0.44, bz * 1.12)
  }
  part(vulcanRotor, new T.CylinderGeometry(0.125, 0.125, 0.10, 14), ink, 0, -0.46, 0)
  part(vulcanRotor, new T.CylinderGeometry(0.125, 0.125, 0.10, 14), gold, 0, -0.02, 0)
  part(vulcanRotor, new T.CylinderGeometry(0.125, 0.125, 0.10, 14), ink, 0, 0.36, 0)
  vulcanGroup.add(vulcanRotor)
  part(vulcanGroup, new T.BoxGeometry(0.08, 0.16, 0.11), ink, 0, -0.34, -0.11, -0.25, 0, 0)
  part(vulcanGroup, new T.BoxGeometry(0.085, 0.18, 0.12), ink, 0, 0.10, -0.10, 0.34, 0, 0)
  part(vulcanGroup, new RoundedBoxGeometry(0.16, 0.28, 0.18, 2, 0.015), gunmetal, 0, 0.26, 0)
  // Huge underslung cylindrical golden ammo drum
  const vulcanMag = new T.Group(); vulcanMag.position.set(0, -0.20, -0.22)
  part(vulcanMag, new T.CylinderGeometry(0.17, 0.17, 0.28, 14), ink, 0, 0, 0, 0, 0, Math.PI / 2)
  part(vulcanMag, new T.CylinderGeometry(0.125, 0.125, 0.30, 12), amber, 0, 0, 0, 0, 0, Math.PI / 2)
  vulcanGroup.add(vulcanMag)
  const vulcanMuzzle = new T.Object3D(); vulcanMuzzle.position.set(0, -1.68, 0.03); vulcanGroup.add(vulcanMuzzle)
  const vulcanGrip = new T.Object3D(); vulcanGrip.position.set(0, 0.12, -0.10); vulcanGroup.add(vulcanGrip)
  const vulcanForegrip = new T.Object3D(); vulcanForegrip.position.set(0, -0.34, -0.11); vulcanGroup.add(vulcanForegrip)
  const vulcanBreech = new T.Object3D(); vulcanBreech.position.set(-0.15, -0.22, 0.06); vulcanGroup.add(vulcanBreech)
  vulcanGroup.visible = false
  gunPivot.add(vulcanGroup)

  // =========================================================================
  // 5. SOLARIS WING-CANNON — Royal White/Gold Swept-Wing Celestial Beam Buster!
  // =========================================================================
  const solarGroup = new T.Group()
  part(solarGroup, new RoundedBoxGeometry(0.18, 0.88, 0.20, 2, 0.022), ceramic, 0, -0.28, 0.03)
  part(solarGroup, new RoundedBoxGeometry(0.22, 0.44, 0.15, 2, 0.02), gold, 0, -0.44, 0.08)
  // Iconic Swept Angelic Radiator Wings fanning dramatically to both sides!
  for (const s of [-1, 1]) {
    part(solarGroup, new RoundedBoxGeometry(0.38, 0.72, 0.045, 2, 0.01), ceramic, s * 0.26, -0.68, 0.05, 0, s * -0.18, s * 0.32)
    part(solarGroup, new T.BoxGeometry(0.32, 0.56, 0.055), gold, s * 0.22, -0.62, 0.05, 0, s * -0.18, s * 0.32)
    glowPart(solarGroup, new T.BoxGeometry(0.035, 1.08, 0.05), cyan, s * 0.085, -1.04, 0.04)
  }
  for (let i = 0; i < 3; i++) {
    glowPart(solarGroup, new T.TorusGeometry(0.14 - i * 0.018, 0.018, 6, 16).rotateX(Math.PI / 2), i === 1 ? gold : cyan, 0, -0.84 - i * 0.32, 0.04)
  }
  part(solarGroup, new T.BoxGeometry(0.075, 0.16, 0.10), ink, 0, -0.34, -0.10, -0.28, 0, 0)
  part(solarGroup, new T.BoxGeometry(0.078, 0.18, 0.11), ink, 0, 0.10, -0.09, 0.35, 0, 0)
  part(solarGroup, new RoundedBoxGeometry(0.14, 0.34, 0.16, 2, 0.015), ceramic, 0, 0.30, 0)
  const solarMag = new T.Group(); solarMag.position.set(0, -0.20, -0.17)
  part(solarMag, new T.CylinderGeometry(0.09, 0.09, 0.26, 10), gold, 0, 0, 0)
  glowPart(solarMag, new T.CylinderGeometry(0.068, 0.068, 0.22, 10), cyan, 0, 0, 0)
  solarGroup.add(solarMag)
  const solarMuzzle = new T.Object3D(); solarMuzzle.position.set(0, -1.64, 0.04); solarGroup.add(solarMuzzle)
  const solarGrip = new T.Object3D(); solarGrip.position.set(0, 0.12, -0.09); solarGroup.add(solarGrip)
  const solarForegrip = new T.Object3D(); solarForegrip.position.set(0, -0.34, -0.10); solarGroup.add(solarForegrip)
  const solarBreech = new T.Object3D(); solarBreech.position.set(-0.11, -0.22, 0.06); solarGroup.add(solarBreech)
  solarGroup.visible = false
  gunPivot.add(solarGroup)

  // =========================================================================
  // 6. SINGULARITY GRAVITY CANNON — Alien Obsidian Twin-Fork + 3 Huge Spinning Gyro Rings!
  // =========================================================================
  const singGroup = new T.Group()
  part(singGroup, new RoundedBoxGeometry(0.20, 0.78, 0.22, 2, 0.025), ink, 0, -0.22, 0.03)
  part(singGroup, new RoundedBoxGeometry(0.24, 0.34, 0.14, 2, 0.02), 0x3b2266, 0, -0.34, 0.08)
  // Wide curved obsidian tuning-fork prongs framing a suspended black-hole orb!
  for (const s of [-1, 1]) {
    part(singGroup, new RoundedBoxGeometry(0.055, 1.15, 0.12, 2, 0.015), ink, s * 0.18, -0.96, 0.04, 0, 0, s * -0.08)
    glowPart(singGroup, new T.BoxGeometry(0.028, 1.05, 0.055), violet, s * 0.14, -0.96, 0.04, 0, 0, s * -0.08)
  }
  const singRing1 = glowPart(singGroup, new T.TorusGeometry(0.20, 0.020, 6, 18), violet, 0, -1.18, 0.04)
  const singRing2 = glowPart(singGroup, new T.TorusGeometry(0.145, 0.016, 6, 16), cyan, 0, -1.18, 0.04)
  const singRing3 = glowPart(singGroup, new T.TorusGeometry(0.26, 0.014, 6, 18), magenta, 0, -1.18, 0.04)
  const singCore = glowPart(singGroup, new T.OctahedronGeometry(0.075, 0), 0x100520, 0, -1.18, 0.04)
  part(singGroup, new T.BoxGeometry(0.075, 0.16, 0.10), ink, 0, -0.34, -0.10, -0.28, 0, 0)
  part(singGroup, new T.BoxGeometry(0.078, 0.18, 0.11), ink, 0, 0.10, -0.09, 0.35, 0, 0)
  part(singGroup, new RoundedBoxGeometry(0.14, 0.32, 0.16, 2, 0.015), ink, 0, 0.28, 0)
  const singMag = new T.Group(); singMag.position.set(0, -0.18, -0.17)
  part(singMag, new T.CylinderGeometry(0.10, 0.10, 0.26, 10), ink, 0, 0, 0)
  glowPart(singMag, new T.CylinderGeometry(0.07, 0.07, 0.22, 10), violet, 0, 0, 0)
  singGroup.add(singMag)
  const singMuzzle = new T.Object3D(); singMuzzle.position.set(0, -1.62, 0.04); singGroup.add(singMuzzle)
  const singGrip = new T.Object3D(); singGrip.position.set(0, 0.12, -0.09); singGroup.add(singGrip)
  const singForegrip = new T.Object3D(); singForegrip.position.set(0, -0.34, -0.10); singGroup.add(singForegrip)
  const singBreech = new T.Object3D(); singBreech.position.set(-0.11, -0.22, 0.06); singGroup.add(singBreech)
  singGroup.visible = false
  gunPivot.add(singGroup)

  // =========================================================================
  // 7. TEMPEST 3-BURST PULSE RIFLE — Triple-Barrel Tactical Precision Carbine
  // =========================================================================
  const burstGroup = new T.Group()
  part(burstGroup, new RoundedBoxGeometry(0.16, 0.92, 0.19, 2, 0.02), ceramic, 0, -0.26, 0.02)
  part(burstGroup, new RoundedBoxGeometry(0.19, 0.42, 0.12, 2, 0.015), gunmetal, 0, -0.42, 0.07)
  // Triple triangular barrel array + cyan magnetic stabilizers
  for (const [bx, bz] of [[0, 0.08], [-0.055, -0.01], [0.055, -0.01]]) {
    part(burstGroup, new T.CylinderGeometry(0.024, 0.026, 1.05, 8), steel, bx, -1.06, bz)
  }
  glowPart(burstGroup, new T.BoxGeometry(0.14, 0.68, 0.03), cyan, 0, -0.94, 0.11)
  part(burstGroup, new RoundedBoxGeometry(0.09, 0.24, 0.11, 2, 0.012), ink, 0, -0.18, 0.16)
  glowPart(burstGroup, new T.BoxGeometry(0.06, 0.03, 0.05), cyan, 0, -0.12, 0.20)
  part(burstGroup, new T.BoxGeometry(0.07, 0.16, 0.10), ink, 0, -0.34, -0.09, -0.24, 0, 0)
  part(burstGroup, new T.BoxGeometry(0.075, 0.18, 0.10), ink, 0, 0.12, -0.08, 0.34, 0, 0)
  part(burstGroup, new RoundedBoxGeometry(0.13, 0.30, 0.15, 2, 0.015), gunmetal, 0, 0.30, 0)
  const burstMag = new T.Group(); burstMag.position.set(0, -0.18, -0.15)
  part(burstMag, new RoundedBoxGeometry(0.08, 0.14, 0.24, 2, 0.012), ink, 0, 0, 0)
  glowPart(burstMag, new T.BoxGeometry(0.085, 0.04, 0.18), cyan, 0, 0, 0)
  burstGroup.add(burstMag)
  const burstMuzzle = new T.Object3D(); burstMuzzle.position.set(0, -1.62, 0.04); burstGroup.add(burstMuzzle)
  const burstGrip = new T.Object3D(); burstGrip.position.set(0, 0.12, -0.08); burstGroup.add(burstGrip)
  const burstForegrip = new T.Object3D(); burstForegrip.position.set(0, -0.34, -0.09); burstGroup.add(burstForegrip)
  const burstBreech = new T.Object3D(); burstBreech.position.set(-0.09, -0.22, 0.05); burstGroup.add(burstBreech)
  burstGroup.visible = false
  gunPivot.add(burstGroup)

  // =========================================================================
  // 8. AEGIS GAUSS ANTI-ARMOR CANNON — Heavy Dual-Coil Hypervelocity Sniper
  // =========================================================================
  const gaussGroup = new T.Group()
  part(gaussGroup, new RoundedBoxGeometry(0.20, 0.96, 0.22, 2, 0.022), ink, 0, -0.24, 0.03)
  part(gaussGroup, new RoundedBoxGeometry(0.23, 0.44, 0.15, 2, 0.018), gold, 0, -0.36, 0.06)
  // Long heavy Gauss barrel + 4 glowing violet-gold electromagnetic induction coils
  part(gaussGroup, new T.CylinderGeometry(0.048, 0.058, 1.55, 10), gunmetal, 0, -1.26, 0.04)
  for (let ci = 0; ci < 4; ci++) {
    const cy = -0.78 - ci * 0.26
    part(gaussGroup, new T.BoxGeometry(0.18, 0.06, 0.16), steel, 0, cy, 0.04)
    glowPart(gaussGroup, new T.TorusGeometry(0.088, 0.016, 6, 14), ci % 2 === 0 ? violet : gold, 0, cy, 0.04, Math.PI / 2, 0, 0)
  }
  part(gaussGroup, new RoundedBoxGeometry(0.14, 0.22, 0.14, 2, 0.014), ink, 0, -2.02, 0.04)
  part(gaussGroup, new T.BoxGeometry(0.075, 0.16, 0.10), ink, 0, -0.36, -0.10, -0.26, 0, 0)
  part(gaussGroup, new T.BoxGeometry(0.078, 0.18, 0.11), ink, 0, 0.12, -0.09, 0.35, 0, 0)
  part(gaussGroup, new RoundedBoxGeometry(0.15, 0.34, 0.17, 2, 0.015), ink, 0, 0.30, 0)
  const gaussMag = new T.Group(); gaussMag.position.set(0, -0.16, -0.17)
  part(gaussMag, new RoundedBoxGeometry(0.10, 0.18, 0.26, 2, 0.014), ink, 0, 0, 0)
  glowPart(gaussMag, new T.BoxGeometry(0.106, 0.05, 0.20), violet, 0, 0, 0)
  gaussGroup.add(gaussMag)
  const gaussMuzzle = new T.Object3D(); gaussMuzzle.position.set(0, -2.14, 0.04); gaussGroup.add(gaussMuzzle)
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

  // Shoulder 6-Tube Micro-Missile Pod
  const missilePod = new T.Group()
  missilePod.position.set(0.56, 1.06, 0.22)
  missilePod.rotation.set(-0.22, -0.08, -0.14)
  hero.add(missilePod)
  part(missilePod, new RoundedBoxGeometry(0.32, 0.24, 0.44, 2, 0.02), gunmetal, 0, 0, 0)
  part(missilePod, new RoundedBoxGeometry(0.34, 0.06, 0.36, 2, 0.012), ceramic, 0, 0.11, 0.02)
  part(missilePod, new T.BoxGeometry(0.04, 0.26, 0.14), amber, 0.16, 0, -0.08)
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      part(missilePod, new T.ConeGeometry(0.03, 0.08, 8), amber, (col - 1) * 0.088, (row - 0.5) * 0.088, -0.24, -Math.PI / 2, 0, 0)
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
      gunPivot.rotation.set(-Math.PI / 2, Math.PI + 0.54, 0.08)
      gunPivot.scale.setScalar(1.42)
    }
  }

  // True Two-Handed Rifle Pose: angled cleanly across chest-right in a -39° heroic shooter stance
  // so LEFT hand cradles foregrip, RIGHT hand grips handle, AND the FULL 2.4-3.0m weapon projects past the right shoulder!
  function setPose({ load = 0, fire = 0, kick = 0, aim = 0, pitchComp = 0, bank = 0 } = {}) {
    if (activeMode !== 'gun') return
    gunPivot.rotation.order = 'YXZ'
    const rx = -Math.PI / 2 - pitchComp + 0.08 - recoilAmt * (0.34 - 0.12 * aim) - kick * (0.12 - 0.04 * aim) - load * 0.22
    const ry = Math.PI + 0.66 - aim * 0.08 + load * 0.30 - bank * 0.10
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
    if (activeId === 'vulcan') rotorSpeed = 32
    flashTimer = 0.065
    muzzleFlash.visible = activeMode === 'gun'
    muzzleFlash.rotation.y = Math.random() * Math.PI * 2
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
