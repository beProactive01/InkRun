import { enterOperation } from './operations.js'
import { OPERATIONS, settleOperation, recordCheckpoint, operationCheckpoint } from './instance-content.js'
import { STORY_ARC, getGuidedNextStep, getActStatus, getStoryClues } from './story-arc.js'
import { advanceTrial, precisionGoal, recordTrial } from './trials.js'
import { createTrialGates } from './trial-gates.js'
import { pilot, SWING, SWING_DURS, ROLL } from './motion.js'
import { createMechaArsenal } from './weapons.js'
import { createVFXSystem } from './vfx.js'
import { bindWorld, armor, sample, moveSuit, followCamera, hitTime, droneHull, bumpDrone, drawVolumes, resolveSolidPoint } from './collision.js'
import { terrainHeight } from './terrain.js'
import { createPipeline } from './quality.js'
import { cockpit, slashArt, getStyleTier } from './cockpit.js'
import { install } from './saber.js'
import { ravine } from './canyon.js'
import { foliage } from './foliage.js'
import { advanceWake, grid, shoreline } from './river.js'
import { illuminate, spray, params, invalidateShadowCache } from './scenery.js'
import { buildSandboxWorld, REGIONS, RELAY_SITES, SUB_BOSS_SITES, CRYSTAL_SITES, CACHE_SITES, TRIAL_COURSES, detectRegion } from './world.js'
import { loadProgress, readProgress, saveProgress, resetProgress, damCleared, getStats, getPilotRank, WEAPONS, REGION_TIERS, getRegionTier, RELIC_VAULTS, DIFFICULTIES, ACHIEVEMENT_DEFS, CONTRACT_POOL, APEX_RAID_DEF, GAUNTLET_DEF, CHAPTERS, STORY_CHARACTERS, ensureContracts, advanceContract, getCurrentChapter } from './progression.js'
import { createHangar } from './hangar.js'
import { createAudio } from './audio.js'
import { createGamepadDriver } from './gamepad.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint, post, time, scan, overdrive, damageVignette, chroma, slowMo, speedFx, atmosphere, WEATHER_MOODS, MOOD_ORDER, updateAtmosphere } from './ink.js'
import { loadProps } from './props.js'
import { hasSculptedFoe, attachSculptedFoe } from './enemies.js'
import { quickReloadReady, foeLimits, reactorHp, syncFoeLimits } from './combat.js'

const $ = id => document.getElementById(id), V = (...a) => new T.Vector3(...a), pi = Math.PI, { sin, cos, abs, min, max } = Math
const renderer = new T.WebGLRenderer({ canvas: $('game'), powerPreference: 'high-performance' })
const scene = new T.Scene()
const cam = new T.PerspectiveCamera(61, 1, 0.1, 4400)
const pipeline = createPipeline(renderer, post, $('quality'))
const fx = $('fx'), ctx = fx.getContext('2d')

let w, h
function resize() {
  w = max(1, innerWidth); h = max(1, innerHeight)
  cam.aspect = w / h; cam.updateProjectionMatrix()
  pipeline.resize(w, h, devicePixelRatio)
  // Cap 2D HUD canvas DPR to 1.5x (3-4x faster 2D composite while remaining razor sharp!)
  const hudScale = min(devicePixelRatio || 1, 1.5)
  const fw = max(1, Math.round(w * hudScale)), fh = max(1, Math.round(h * hudScale))
  if (fx.width !== fw) fx.width = fw
  if (fx.height !== fh) fx.height = fh
  ctx.setTransform(fw / w, 0, 0, fh / h, 0, 0)
}
let resizeAfter = 0
onresize = () => { resizeAfter = performance.now() + 140 }
resize()

let seed = 731
const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
const mats = [0, 1, 2, 3, 4].map(paint), ink = 0x202437, steel = 0x65768a, gold = 0xffb524, white = 0xffefd6
function add(p, m, x = 0, y = 0, z = 0) { p.add(m); m.position.set(x, y, z); return m }
const group = (p, ...a) => add(p, new T.Group(), ...a)
function mesh(p, g, c, x, y, z, m = 0) {
  const col = new Float32Array(g.attributes.position.count * 3)
  for (let i = 0; i < col.length; i += 3) { col[i] = (c >> 16) / 255; col[i + 1] = ((c >> 8) & 255) / 255; col[i + 2] = (c & 255) / 255 }
  g.setAttribute('color', new T.BufferAttribute(col, 3))
  return add(p, new T.Mesh(g, mats[m]), x, y, z)
}
const box = (p, c, x, y, z, a, b, d, r = 0) => mesh(p, r ? new RoundedBoxGeometry(a, b, d, 2, r) : new T.BoxGeometry(a, b, d), c, x, y, z)
const cyl = (p, c, x, y, z, r, b, r2 = r, k = 12, m = 0) => mesh(p, new T.CylinderGeometry(r, r2, b, k), c, x, y, z, m)
function batch(p) {
  p.updateWorldMatrix(true, true)
  const old = p.children.slice(), inv = p.matrixWorld.clone().invert()
  for (const mat of mats) {
    const gs = []
    p.traverse(o => {
      if (o.material === mat) {
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
        g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
        g.deleteAttribute('uv')
        gs.push(g)
      }
    })
    if (gs.length) {
      const merged = mergeGeometries(gs)
      merged.computeBoundingBox(); merged.computeBoundingSphere()
      add(p, new T.Mesh(merged, mat))
    }
  }
  old.forEach(o => p.remove(o))
}

// ============================================================================
// WORLD CONSTRUCTION: Sky, Water, Iconic Canyon + 8-Sector Grounded Watershed
// ============================================================================
const sky = mesh(scene, new T.SphereGeometry(2200, 36, 18), white, 0, 0, 0, 3)
const water = mesh(scene, grid(), white, 0, 0, -200, 2)
const sites = ravine(scene, mats[1])
cam.layers.enable(1); cam.layers.enable(2)

const env = group(scene)
for (let k = 0; k < 3; k++) {
  const z = -19 - 6 * k
  box(env, 0xa8a196, -21.2, 5.5, z, 9.1, 3.8, 5.96)
  if (k === 1) {
    box(env, 0x515d69, -21.3, 9.1, z, 6.8, 3.2, 7.9)
    box(env, 0x222737, -21.3, 10.6, z, 7, 0.24, 8.1)
    for (let u = 0; u < 9; u++) box(env, 0x92979c, -17.8, 8.22 + u * 0.205, z, 0.12, 0.095, 7.74)
  }
  box(env, ink, -21.2, 7.54, z, 9.56, 0.29, 6)
  box(env, steel, -21.2, 7.65, z, 9.72, 0.13, 6)
  for (let t = 0; t < 4; t++) {
    box(env, ink, -16.604, 5, z + t * 1.4 - 2.1, 0.16, 2.78, 0.48)
    box(env, steel, -16.493, 5, z + t * 1.4 - 2.07, 0.13, 2.78, 0.43)
  }
  for (let t = 0; t < 3; t++) box(env, steel, -16.6, 8.2, z + t * 2 - 2, 0.12, 1.2, 0.14)
  for (const t of [7.99, 8.72]) box(env, ink, -16.6, t, z, 0.135, 0.117, 6)
}
box(env, 0x363229, -13.4, 4.51, -28, 1.8, 1.72, 1.78)
for (const k of [-1, 1]) box(env, gold, -13.4, 4.51, -28 + k * 0.78, 1.95, 1.86, 0.17)
cyl(env, ink, -12.39, 4.53, -28, 0.51, 0.25).rotation.z = pi / 2
for (let i = 0; i < 42; i++) {
  const z = -i * 0.93
  box(env, 0x81756c, -12.7, 3.67, z, 8, 0.016, 0.024)
  box(env, i % 4 ? white : gold, -11.6, 3.696, z, 0.3, 0.022, 0.63)
  box(env, ink, -7.48, 2, z, 0.05, 2, 0.045)
  if (i % 4 === 0) {
    box(env, ink, -7.365, 1.65, z, 0.25, 3.3, 0.21)
    box(env, steel, -7.15, 1.68, z, 0.29, 3.3, 0.17)
    box(env, 0x555763, -7.31, 1.75, z + 1.88, 0.16, 3.06, 3.48)
    box(env, ink, -7.22, 1.89, z + 1.85, 0.19, 0.177, 4.04).rotation.x = 0.659
  }
}
{
  const z = -24
  for (const side of [-1, 1]) {
    box(env, ink, -13.6, 4.6, z + side * 1.26, 0.11, 1.95, 0.105)
    box(env, steel, -15, 5.58, z + side * 1.25, 2.83, 0.091, 0.135)
    for (let k = 0; k < 8; k++) box(env, 0x976041, -16.21 + k * 0.35, 4.6, z + side * 1.43, 0.083, 1.72, 0.068)
  }
  box(env, 0xb97642, -15, 4.6, z, 2.7, 1.9, 2.83)
  for (const k of [-1, 1]) box(env, ink, -15, 4.6, z + k, 2.78, 1.94, 0.13)
  for (let k = 0; k < 5; k++) box(env, 0x944023, -13.63, 3.89 + k * 0.34, z, 0.05, 0.06, 2.74)
}
for (const z of [-67, -165, -319]) {
  const station = group(env)
  station.position.set(z === -67 ? 3.4 : 0, z === -67 ? -5.55 : 0, 0)
  cyl(station, steel, -16, 9, z, 1.15, 18, 1.74)
  cyl(station, ink, -16, 16, z, 5, 3, 1)
  cyl(station, white, -16, 18, z, 4.6, 1.4, 5)
  cyl(station, ink, -16, 19, z, 4.55, 1)
  cyl(station, steel, -16, 19.73, z, 4.68, 0.53)
  for (let k = 0; k < 12; k++) {
    const a = k * pi / 6
    const p = group(station, -16 + 4.52 * cos(a), 18.05, z + 4.52 * sin(a))
    p.rotation.y = -a
    box(p, 0x383e43, 0.14, 0, 0, 0.55, 1.27, 2.27)
    box(p, steel, 0.46, 0.34, 0, 0.4, 0.5, 2.11)
    box(p, ink, 0.36, -0.38, 0, 0.31, 0.33, 1.98)
    for (const side of [-1, 1]) box(p, 0xada897, 0.51, -0.32, side * 0.84, 0.19, 0.63, 0.12)
  }
  cyl(station, 0x8b8d92, -16, 20.64, z, 2.17, 1.51, 3.14, 8)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const x = -16 + s * (1.29 + j * 0.13)
      cyl(station, j === 0 ? 0x443e3f : steel, x, 9, z + (j - 1) * 0.44, 0.111, 16, 0.15, 8)
    }
    for (let j = 0; j < 3; j++) {
      const brace = box(station, steel, -16 + s * 2.67, 12.47, z + j * 0.83 - 0.77, 0.29, 7.1, 0.27)
      brace.rotation.z = -s * 0.434
    }
  }
  for (let j = 0; j < 9; j++) cyl(station, ink, -16, 1.2 + j * 1.46, z, 1.95 - j * 0.06, 0.114, 1.95 - j * 0.06)
  for (let i = 0; i < 18; i++) {
    const a = i * pi / 9
    box(station, steel, -16 + 4.54 * cos(a), 19, z + 4.54 * sin(a), 0.18, 1.46, 0.19)
    box(station, 0x87efff, -16 + 4.56 * cos(a + 0.12), 19, z + 4.56 * sin(a + 0.12), 0.19, 0.14, 0.19)
  }
  // Omit vertical antenna pins on z=-165 so relay_canyon mounts flush onto the flat tower cap!
  if (z !== -165) {
    for (let i = 0; i < 5; i++) cyl(station, steel, -16 + i * 0.6, 20, z, 0.16, 4 + i * 1.29)
  }
}
for (const Z of [-73, -206, -363]) {
  spray(scene, Z === -73 ? -20 : -17, Z, time)
  const g = new T.PlaneGeometry(1, 1, 64, 22), a = g.attributes.position
  for (let k = 0; k < a.count; k++) {
    const u = 0.5 - a.getY(k), v = a.getX(k), i = 50 * v, first = Z === -73
    a.setXYZ(k, (first ? -24 : -23) + (first ? 6.2 : 7.9) * Math.sqrt(u) + 0.21 * sin(i * 0.68) + u * 0.094 * sin(i + u * 18), (first ? 19.1 : 24.3) * (1 - u) - u + 0.26 * sin(i * 0.7), Z + 6.8 + v * (13 + 2 * u) + 0.27 * sin(4 * u + i * 0.21))
  }
  g.computeVertexNormals(); mesh(env, g, white, 0, 0, 0, 4)
}
for (let j = 0; j < 9; j++) {
  const z = 12 - j * 6
  box(env, steel, -18, 1, z, 21, 5, 6)
  box(env, 0xb9b3a4, -18, 3.56, z, 21, 0.2, 5.93)
  for (const x of [-9, -15]) box(env, gold, x, 3.68, z, 0.19, 0.03, 4)
  for (let i = 0; i < 3; i++) box(env, ink, -7.7, 4, z + i * 2 - 2, 0.1, 1, 0.1)
  box(env, ink, -7.7, 4.5, z, 0.086, 0.086, 6)
  box(env, steel, -7.7, 4.17, z, 0.072, 0.072, 6)
  box(env, ink, -7.36, 3.11, z, 0.31, 0.31, 6)
  box(env, steel, -7.26, 3.33, z, 0.12, 0.12, 6)
  for (let k = 0; k < 5; k++) box(env, k % 2 ? ink : gold, -10.1, 3.694, z + k * 0.135, 1.52, 0.026, 0.12)
  if (j === 0 || j === 3 || j === 6) {
    for (let k = 0; k < 4; k++) {
      const dz = z + k * 2.9 - 4
      box(env, steel, -17.45, 5, dz, 0.2, 3, 1.15)
      for (let t = 0; t < 6; t++) box(env, ink, -17.33, 5.3 + t * 0.15, dz, 0.12, 0.07, 0.98)
      box(env, ink, -17.4, 9.55, dz, 0.11, 1, 0.11)
    }
    box(env, steel, -17.4, 10, z, 0.09, 0.09, 12)
    box(env, 0x707882, -22, 6, z, 9, 5, 12)
    for (let k = 0; k < 7; k++) box(env, 0x4f5c6c, -17.24, 7.31 + k * 0.198, z, 0.15, 0.064, 11.8)
    for (let k = 0; k < 10; k++) box(env, ink, -17.28, 8, z - 5.4 + k * 1.16, 0.16, 1.58, 0.098)
    for (let k = 0; k < 5; k++) box(env, 0x293341, -17.443, 6.71 + k * 0.068, z, 0.13, 0.036, 12)
    box(env, ink, -22, 8, z, 9.3, 1.2, 12.2)
    box(env, steel, -22, 9, z, 9.6, 0.54, 12.6)
    for (let k = 0; k < 8; k++) box(env, steel, -17.34, 8, z + k * 1.5 - 5.3, 0.1, 1.4, 0.13)
  }
}
box(env, steel, 15, 8.6, -119, 25, 0.77, 3.9)
for (let k = 0; k < 12; k++) {
  box(env, ink, 3 + k * 2, 7.58, -117.5, 0.126, 2.66, 0.13).rotation.z = k % 2 ? 0.83 : -0.83
  box(env, ink, 3 + k * 2, 9.41, -117.5, 0.071, 1.02, 0.08)
}
box(env, ink, 14, 6.7, -117.5, 24, 0.18, 0.15)
box(env, ink, 14, 9.96, -117.5, 24, 0.091, 0.088)
box(env, steel, 16, 4, -119, 1.82, 9, 2)
box(env, ink, 16.25, 10.65, -119, 0.24, 3.7, 0.23)
box(env, steel, 17.46, 12.44, -119, 6.75, 0.3, 0.22).rotation.z = 0.16
box(env, ink, 20.34, 11.86, -119, 0.046, 2.19, 0.06)

const gates = [-81, -179, -284, -402], gateX = [10.5, -9, 6, 0], gateY = [13, 12, 12, 12]
gates.forEach((z, j) => {
  const x = gateX[j]
  for (let i = 0; i < 32; i++) {
    const a = i * pi / 16
    if (i >= 10 && i <= 12) continue
    const seg = group(env, x + cos(a) * 14, gateY[j] + sin(a) * 14, z); seg.rotation.z = a
    box(seg, ink, 0, 0, 0, 2, 2.84, 2)
    box(seg, i % 4 ? 0xc1c3c7 : 0x616571, 0.22, 0, 0.1, 1.7, 2.53, 2.3)
    for (const side of [-1, 1]) {
      box(seg, 0x939692, side * 0.66, 0, 1.39, 0.094, 2.58, 0.19)
      box(seg, ink, 0, side * 1.06, 1.39, 1.72, 0.13, 0.18)
      for (let k = 0; k < 3; k++) box(seg, 0xb2ad9e, 0.04, side * (0.48 + k * 0.17), 1.45, 0.58, 0.066, 0.18)
      if (i === 9 || i === 13) box(seg, steel, side * 0.45, i === 9 ? 1.87 : -1.87, 0.52, 0.1, 2.3, 0.14)
    }
    box(seg, 0xaab1b6, 0.28, 0, 1.33, 1.12, 1.94, 0.16)
    for (const k of [-1, 1]) box(seg, 0x353942, 0.21, 0.74 * k, 1.423, 0.55, 0.066, 0.014)
    box(seg, 0x8c9599, -0.87, 0, 1.06, 0.23, 2.72, 0.17)
  }
  cyl(env, steel, x + 14, 4, z, 1.1, 12, 2)
  box(env, ink, x + 14, 4, z, 2, 8, 4)
  box(env, steel, x + 13, 12, z - 1.5, 0.9, 25, 1.34).rotation.z = -0.12
  box(env, ink, x + 14.65, 22, z - 1.5, 0.19, 9, 1.34).rotation.z = -0.12
})
batch(env)

const sandbox = buildSandboxWorld(scene, mats, time)
foliage(scene, [...sites, ...sandbox.sites], time, pipeline.samples)
params.bankTex.value = shoreline(scene, [mats[0], mats[1]])
const world = bindWorld(scene, [mats[0], mats[1]])
invalidateShadowCache()

// ============================================================================
// HERO MECH, ARSENAL, VFX & BAKED PROPS
// ============================================================================
const rig = group(scene), hero = group(rig), jets = []
function nozzle(p, x, y, z, r) {
  const flame = group(p, x, y, z)
  for (const [i, c] of [0xff217a, 0xff8c27, 0xfffdcf].entries()) {
    const b = add(flame, new T.Mesh(new T.ConeGeometry(r * (0.78 - i * 0.15), 2.25 - i * 0.38, 10), new T.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: i ? 0.97 : 0.77 })), 0, 0, 1.125 - i * 0.19)
    b.rotation.x = pi / 2; b.renderOrder = 3 + i; b.layers.set(1)
  }
  flame.rotation.x = y > 0 ? 1.12 : 1.50
  flame.rotation.y = x > 0 ? 0.08 : x < 0 ? -0.12 : p.scale.x * 0.1
  jets.push(flame)
}
const joints = install(hero, nozzle), { elbows, mat: heroMat } = joints
const arsenal = createMechaArsenal(elbows, hero, mats[0])
const vfx = createVFXSystem(scene)
const props = loadProps()
// Props material should NOT shift livery or glow with hero overdrive
props.mat.uniforms.livery.value = -1

const sword = group(elbows[1], 0, -0.68, 0)
add(sword, new T.Mesh(props.geometries.hilt, props.mat))
// Glowing plasma crossguard emitter + sharper dual-layer energy katana blade!
const saberGuard = add(sword, new T.Mesh(new T.BoxGeometry(0.32, 0.065, 0.14), new T.MeshBasicMaterial({ color: 0x3ef8ff })), 0, -0.26, 0)
saberGuard.layers.set(1)
const saberOuterMat = new T.MeshBasicMaterial({ color: 0x17efff, transparent: true, opacity: 0.88 })
for (let i = 0; i < 2; i++) {
  const b = add(sword, new T.Mesh(new T.ConeGeometry(i ? 0.078 : 0.155, 2.25, 4), i ? new T.MeshBasicMaterial({ color: 0xffffff }) : saberOuterMat), 0, -1.42, i * 0.03)
  b.rotation.z = pi; b.scale.set(1.0, 1.0, 0.42); b.layers.set(1)
}
const motion = pilot(rig, hero, joints, sword, jets), body = armor(hero, joints)

// Persistent sandbox progression
const state = loadProgress()
let stats = getStats(state)
heroMat.uniforms.livery.value = state.livery
joints.setChassis(state.chassis)
arsenal.setWeapon(state.primary)

// ============================================================================
// AI TACTICAL WINGMAN 「影隼-02」 (Autonomous Allied Strike Fighter)
// ============================================================================
const wingman = group(scene)
const wingHullMesh = add(wingman, new T.Mesh(props.geometries.wingman, props.mat))
wingHullMesh.layers.set(1)
const wingThrusters = []
const wingFlameGeo = new T.ConeGeometry(0.18, 1.25, 8)
const wingFlameMat = new T.MeshBasicMaterial({ color: 0x42f0ff, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.88 })
const wingCoreMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.95 })
for (const s of [-1, 1]) {
  const fl = group(wingman, s * 0.34, 0, -1.52)
  fl.rotation.x = pi / 2
  const outer = add(fl, new T.Mesh(wingFlameGeo, wingFlameMat), 0, -0.58, 0); outer.rotation.z = pi; outer.layers.set(1)
  const inner = add(fl, new T.Mesh(wingFlameGeo, wingCoreMat), 0, -0.38, 0); inner.rotation.z = pi; inner.scale.set(0.52, 0.62, 0.52); inner.layers.set(1)
  wingThrusters.push(fl)
}
wingman.scale.setScalar(1.12)
wingman.visible = state.wingmanEnabled !== false

// ============================================================================
// ENEMIES (6 Distinct Archetypes with Bespoke AO-Baked Hard-Surface Models!)
// ============================================================================
const droneFlameGeo = new T.ConeGeometry(0.24, 1.45, 8)
const droneFlameMat = new T.MeshBasicMaterial({ color: 0x42e8ff, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.82 })
const droneCoreMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.92 })
const chargeGeo = new T.SphereGeometry(0.32, 8, 6)
const chargeMat = new T.MeshBasicMaterial({ color: 0xff284d, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.92 })
const shieldGeo = new T.TorusGeometry(2.9, 0.22, 8, 24)
const shieldMat = new T.MeshBasicMaterial({ color: 0x4ef6ff, transparent: true, opacity: 0.78, blending: T.AdditiveBlending, depthWrite: false })
const bossRingGeo = new T.TorusGeometry(4.4, 0.30, 8, 28)
const bossRingMat = new T.MeshBasicMaterial({ color: 0xffb830, transparent: true, opacity: 0.84, blending: T.AdditiveBlending, depthWrite: false })
const beamGeo = new T.CylinderGeometry(0.35, 0.35, 140, 8, 1, true)
const redBeamMat = new T.MeshBasicMaterial({ color: 0xff2850, transparent: true, opacity: 0.28, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
const goldBeamMat = new T.MeshBasicMaterial({ color: 0xffcf33, transparent: true, opacity: 0.38, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
const cyanBeamMat = new T.MeshBasicMaterial({ color: 0x42f4ff, transparent: true, opacity: 0.18, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })

const foes = []
const plasmaMines = []
const mineBodyGeo = new T.OctahedronGeometry(0.95, 0)
const mineBodyMat = new T.MeshBasicMaterial({ color: 0x1a1e2e })
const mineCoreGeo = new T.OctahedronGeometry(0.55, 0)
const mineCoreMat = new T.MeshBasicMaterial({ color: 0xff2850 })
const mineRingGeo = new T.TorusGeometry(1.38, 0.08, 6, 16)
const mineRingMat = new T.MeshBasicMaterial({ color: 0xffaa28, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false })

function spawnPlasmaMine(origin, shooter) {
  if (plasmaMines.length >= 16) {
    const old = plasmaMines.shift(); scene.remove(old.o)
  }
  const o = group(scene, origin.x, origin.y, origin.z)
  const b = add(o, new T.Mesh(mineBodyGeo, mineBodyMat)); b.layers.set(1)
  const core = add(o, new T.Mesh(mineCoreGeo, mineCoreMat)); core.layers.set(1)
  const ring = add(o, new T.Mesh(mineRingGeo, mineRingMat)); ring.layers.set(1)
  plasmaMines.push({ o, core, ring, shooter, age: 0, life: 16, baseY: origin.y })
}

function detonatePlasmaMine(m, byPlayer = false) {
  const idx = plasmaMines.indexOf(m)
  if (idx < 0) return // A previous link in the same chain already detonated this mine.
  plasmaMines.splice(idx, 1)
  const p = m.o.position.clone()
  scene.remove(m.o)
  spawnExplosion(p, byPlayer ? 1.85 : 1.35)
  sfx.explode(byPlayer ? 1.35 : 1.05, 'missile', spatialPan(p))
  shockwave(p, byPlayer ? '#ffcf33' : '#ff2850', byPlayer ? 165 : 115, 0.45)
  if (byPlayer) {
    callout(p.clone().add(V(0, 3, 0)), '引爆感应雷', '#ffcf33', 20)
    const r = 21
    for (const f of foes) {
      if (!f.o.visible || f.dying > 0) continue
      const d = f.o.position.distanceTo(p)
      if (d < r) {
        if (f.shield > 0) { f.shield = 0; if (f.shieldMesh) f.shieldMesh.visible = false }
        f.staggerT = max(f.staggerT, 2.8)
        wound(f, 8.5 * (1 - d / (r * 1.45)), 'missile')
      }
    }
    for (const other of [...plasmaMines]) {
      if (other.o.position.distanceTo(p) < 18) detonatePlasmaMine(other, true)
    }
  } else if (pos.distanceTo(p) < 11 && roll <= 0) {
    applyPlayerDamage(195, p)
  }
}

function foeClearance(kind, scale = 1) {
  const base = kind === 'dreadnought' ? 9.2 : kind === 'boss' ? 8.6 : kind === 'cruiser' ? 8.0 : (kind === 'titan' || kind === 'carrier') ? 7.2 : (kind === 'artillery_barge') ? 6.4 : (kind === 'gunship' || kind === 'vanguard') ? 5.6 : (kind === 'heavy' || kind === 'bomber' || kind === 'aegis_weaver') ? 5.0 : kind === 'valkyrie_ace' ? 4.6 : kind === 'sniper' ? 4.2 : 3.8
  return min(15.5, base * max(0.85, min(1.85, scale * 0.68)))
}
const _foePrev = V(), _wingPrev = V(), _dieDir = V()

function spawnFoe({ kind = 'hunter', region = 'canyon', home, hpBase, scale = 1, orbitR = 7, bob = 3, eventTag = false, bountyTag = false, arenaTag = false, subBossId = null, subBossName = '', subBossDef = null, isApex = false }) {
  const safeHome = home.clone()
  if (kind !== 'turret') resolveSolidPoint(world, null, safeHome, foeClearance(kind, scale), terrainHeight)
  const o = group(scene)
  o.position.copy(safeHome)
  o.scale.setScalar(scale)
  const geoMap = {
    hunter: props.geometries.drone,
    heavy: props.geometries.heavy,
    sniper: props.geometries.sniper,
    titan: props.geometries.titan,
    carrier: props.geometries.carrier,
    boss: props.geometries.boss,
    turret: props.geometries.turret,
  }
  if (hasSculptedFoe(kind)) {
    attachSculptedFoe(o, kind, props.mat)
  } else {
    const hullMesh = add(o, new T.Mesh(geoMap[kind] || props.geometries.drone, props.mat))
    hullMesh.layers.set(1)
  }

  const thrusters = []
  if (kind === 'hunter') {
    for (const s of [-1, 1]) {
      const tilt = -s * 0.36, ux = sin(tilt), uy = cos(tilt)
      const fl = group(o, s * 1.99 + ux * 0.96, 0.14 - uy * 0.96, 0); fl.rotation.z = tilt
      const outer = add(fl, new T.Mesh(droneFlameGeo, droneFlameMat), 0, -0.68, 0); outer.rotation.z = pi; outer.layers.set(1)
      const inner = add(fl, new T.Mesh(droneFlameGeo, droneCoreMat), 0, -0.46, 0); inner.rotation.z = pi; inner.scale.set(0.52, 0.64, 0.52); inner.layers.set(1)
      thrusters.push(fl)
    }
  } else if (kind !== 'turret') {
    const offsets = kind === 'dreadnought'
      ? [[-3.45, 0.25, -8.2], [3.45, 0.25, -8.2], [-5.25, -0.1, -6.5], [5.25, -0.1, -6.5]]
      : kind === 'valkyrie_ace'
        ? [[-0.62, 0.12, -2.15], [0.62, 0.12, -2.15]]
        : kind === 'boss'
      ? [[-1.95, 0.18, -2.25], [1.95, 0.18, -2.25], [-3.18, 0.14, -2.15], [3.18, 0.14, -2.15]]
      : kind === 'cruiser'
        ? [[-1.65, 0.15, -6.95], [1.65, 0.15, -6.95], [-3.15, -0.18, -4.65], [3.15, -0.18, -4.65]]
        : kind === 'artillery_barge'
          ? [[-2.15, -0.25, -5.75], [2.15, -0.25, -5.75]]
          : kind === 'aegis_weaver'
            ? [[0, 0, -1.75]]
            : kind === 'titan'
              ? [[-2.25, 0.18, -2.26], [2.25, 0.18, -2.26], [-3.25, 0.18, -2.26], [3.25, 0.18, -2.26]]
              : kind === 'carrier'
                ? [[-2.75, 0.05, -2.68], [2.75, 0.05, -2.68], [-3.55, 0.05, -2.68], [3.55, 0.05, -2.68]]
                : kind === 'gunship'
                  ? [[-0.65, 0.85, -1.85], [0.65, 0.85, -1.85]]
                  : kind === 'vanguard'
                    ? [[-0.45, 0.78, -1.42], [0.45, 0.78, -1.42]]
                    : kind === 'bomber'
                      ? [[-2.48, 0.02, -3.05], [2.48, 0.02, -3.05]]
                      : kind === 'interceptor'
                        ? [[-0.38, -0.02, -2.65], [0.38, -0.02, -2.65]]
                        : kind === 'berserker'
                          ? [[-0.45, 0.35, -0.68], [0.45, 0.35, -0.68]]
                          : kind === 'heavy'
                            ? [[-2.34, 0.04, -1.52], [2.34, 0.04, -1.52]]
                            : [[-0.44, 0.04, -1.60], [0.44, 0.04, -1.60]]
    for (const [tx, ty, tz] of offsets) {
      const fl = group(o, tx, ty, tz); fl.rotation.x = pi / 2
      const outer = add(fl, new T.Mesh(droneFlameGeo, droneFlameMat), 0, -0.65, 0); outer.rotation.z = pi; outer.layers.set(1)
      const inner = add(fl, new T.Mesh(droneFlameGeo, droneCoreMat), 0, -0.42, 0); inner.rotation.z = pi; inner.scale.set(0.5, 0.62, 0.5); inner.layers.set(1)
      thrusters.push(fl)
    }
  }

  let shieldMesh = null
  if (kind === 'heavy' || kind === 'bomber' || kind === 'gunship' || kind === 'vanguard' || kind === 'artillery_barge' || kind === 'valkyrie_ace') {
    shieldMesh = add(o, new T.Mesh(shieldGeo, shieldMat)); shieldMesh.layers.set(1)
  } else if (kind === 'titan' || kind === 'carrier' || kind === 'cruiser' || kind === 'dreadnought') {
    shieldMesh = add(o, new T.Mesh(bossRingGeo, shieldMat)); shieldMesh.layers.set(1)
  } else if (kind === 'boss') {
    shieldMesh = add(o, new T.Mesh(bossRingGeo, bossRingMat)); shieldMesh.layers.set(1)
  }

  const charge = group(o)
  if (kind === 'turret') {
    for (const s of [-1, 1]) { const m = add(charge, new T.Mesh(chargeGeo, chargeMat), s * 0.48, 0.26, 2.65); m.layers.set(1) }
  } else if (kind === 'sniper') {
    const m = add(charge, new T.Mesh(chargeGeo, chargeMat), 0, -0.06, 2.95); m.layers.set(1)
  } else if (kind === 'dreadnought') {
    for (const s of [-1, 1]) { const m = add(charge, new T.Mesh(chargeGeo, chargeMat), s * 2.85, 0.42, 9.6); m.scale.setScalar(2.1); m.layers.set(1) }
  } else if (kind === 'cruiser') {
    const m = add(charge, new T.Mesh(chargeGeo, chargeMat), 0, 0.14, 8.65); m.scale.setScalar(1.85); m.layers.set(1)
  } else if (kind === 'artillery_barge') {
    for (const s of [-1, 1]) { const m = add(charge, new T.Mesh(chargeGeo, chargeMat), s * 0.88, 2.35, 4.75); m.scale.setScalar(1.15); m.layers.set(1) }
  } else if (kind === 'titan') {
    const m = add(charge, new T.Mesh(chargeGeo, chargeMat), 0, 0.08, 2.84); m.scale.setScalar(1.85); m.layers.set(1)
  } else if (kind === 'carrier') {
    for (const s of [-1, 1]) { const m = add(charge, new T.Mesh(chargeGeo, chargeMat), s * 3.15, -0.05, 2.60); m.scale.setScalar(1.5); m.layers.set(1) }
  } else if (kind === 'boss') {
    const m = add(charge, new T.Mesh(chargeGeo, chargeMat), 0, 0.12, 2.55); m.scale.setScalar(2.1); m.layers.set(1)
  } else {
    for (const s of [-1, 1]) { const m = add(charge, new T.Mesh(chargeGeo, chargeMat), s * 0.86, -0.48, 1.42); m.layers.set(1) }
  }
  charge.visible = false

  // Dedicated 3D Laser / Tether Handle for Snipers, Ronin Dash, Aegis Weaver Shield-Link, Cruisers, Titans & Boss Sweep!
  const beam = kind === 'sniper'
    ? vfx.createBeamHandle(0xff2488, 0.14)
    : kind === 'berserker'
      ? vfx.createBeamHandle(0xff2066, 0.18)
      : kind === 'aegis_weaver'
        ? vfx.createBeamHandle(0x42f8ff, 0.28)
        : kind === 'dreadnought'
          ? vfx.createBeamHandle(0xff3460, 0.62)
          : kind === 'valkyrie_ace'
            ? vfx.createBeamHandle(0xff3460, 0.18)
            : (kind === 'titan' || kind === 'cruiser')
          ? vfx.createBeamHandle(0x42e8ff, 0.56)
          : kind === 'boss'
            ? vfx.createBeamHandle(isApex ? 0xffcf33 : 0xff1e58, 0.65)
            : null

  const { maxHp, acsMax } = foeLimits({ kind, hpBase, region, arenaTag, bountyTag, isApex }, state.threatLevel, stats.enemyHpMul)
  const hitBound = (kind === 'dreadnought' ? 10.8 : kind === 'cruiser' ? 9.5 : (kind === 'boss' || kind === 'titan' || kind === 'carrier') ? 6.2 : kind === 'artillery_barge' ? 6.4 : (kind === 'gunship' || kind === 'vanguard') ? 5.2 : kind === 'valkyrie_ace' ? 4.4 : 3.4) * scale
  // Exposed 3D Glowing Reactor Weakpoint Core on Colossal Warships & Bosses (1.65x CRIT + 1.9x ACS!)
  let weakpoint = null, weakRadius = 0
  if (kind === 'boss' || kind === 'dreadnought' || kind === 'cruiser' || kind === 'titan' || kind === 'carrier' || kind === 'artillery_barge') {
    weakpoint = new T.Group()
    const wy = kind === 'dreadnought' ? 1.85 : kind === 'boss' ? 1.55 : kind === 'cruiser' ? 1.35 : kind === 'titan' ? 1.45 : kind === 'carrier' ? 1.25 : 1.15
    const wz = kind === 'dreadnought' ? 0.95 : kind === 'cruiser' ? 0.85 : kind === 'boss' ? 0.65 : 0.45
    weakpoint.position.set(0, wy, wz)
    const coreMesh = new T.Mesh(new T.OctahedronGeometry(0.68, 0), new T.MeshBasicMaterial({ color: 0xffcf33 }))
    coreMesh.layers.set(1)
    const ringMesh = new T.Mesh(new T.TorusGeometry(0.95, 0.14, 8, 20), new T.MeshBasicMaterial({ color: 0xff3258, transparent: true, opacity: 0.92, blending: T.AdditiveBlending, depthWrite: false }))
    ringMesh.layers.set(1)
    weakpoint.add(coreMesh, ringMesh)
    o.add(weakpoint)
    weakRadius = max(3.6, scale * 1.48)
  }
  const f = {
    kind, region, home: safeHome.clone(), o, velocity: V(), hull: droneHull(o, kind), hitBound, offset: V(),
    weakpoint, weakRadius, weakHp: weakpoint ? reactorHp(maxHp) : 0, weakBroken: false,
    hp: maxHp, maxHp, hpBase, acs: 0, acsMax, acsDecayT: 0, dmgSmokeT: 0, colossalDying: false, chainBoomT: 0,
    shield: shieldMesh && kind !== 'boss' ? 1 : 0, shieldMesh,
    supportTarget: null, supportedBy: null,
    cool: 1.6 + rnd() * 1.8, launchCool: 4.5, spawnedDrones: 0, thrusters, charge, beam, hitFlash: 0, smokeCool: 0,
    orbitR, bob, phase: rnd() * 6.28, respawn: 0, eventTag, bountyTag, arenaTag,
    subBossId, subBossName, subBossDef, isApex,
    // Physical death spiral state
    dying: 0, deathVel: V(), deathSpin: V(),
    // Tactical AI state: flanking, predictive bursts, stagger, evasive jinks, blink-dash, missile lock & Ronin melee lunge!
    aiPos: safeHome.clone(), flankSign: rnd() < 0.5 ? -1 : 1, wallTurnCool: 0, burstLeft: 0, burstGap: 0,
    staggerT: 0, staggerImmuneT: 0, staggerBank: 0, staggerVel: V(), jinkCool: 0, blinkCool: 4.5 + rnd() * 3.0,
    dashWarnT: 0, dashLungeT: 0, dashDir: V(), mineCool: 3.5 + rnd() * 2.0,
    missileLock: 0, missileCool: 5.5 + rnd() * 3.5,
    // Sniper telegraph, Titan/Cruiser Prism Sweep & Boss multi-phase state
    sniperLock: 0, sniperAim: V(),
    bossPhase: 1, bossLaserT: 0, bossLaserWarn: 0, bossSweepStart: V(), bossSweepEnd: V(), bossEscorts: false,
  }
  foes.push(f)
  return f
}

function animateVanguard(f, t, dt) {
  const r = f.o.userData.rig
  const k = (cur, tgt, rate) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt))
  const speed = T.MathUtils.clamp(f.velocity.length() / 34, 0, 1)
  const mode = f.staggerT > 0 ? 'stagger' : (f.vgMode || '')
  f.swingT = max(0, (f.swingT || 0) - dt)
  const raised = mode === 'warn' || mode === 'lunge'
  const guarding = mode === '' && f.missileLock <= 0 && !f.charge.visible

  // Legs: crisp flight stride while strafing, swept back on lunge, crouched on warn, limp on stagger
  const stride = Math.sin(t * 6.5 + f.phase) * 0.42 * speed
  let legLx = 0.22 + stride, legRx = 0.22 - stride
  let legLz = -0.05, legRz = 0.05
  if (mode === 'lunge') { legLx = 0.72; legRx = 0.56; legLz = -0.10; legRz = 0.10 }
  else if (mode === 'warn') { legLx = -0.42; legRx = 0.28; legLz = -0.16; legRz = 0.16 }
  else if (mode === 'stagger') { legLx = 0.48 + Math.sin(t * 5) * 0.08; legRx = 0.26 - Math.sin(t * 5) * 0.08 }
  r.legL.rotation.x = k(r.legL.rotation.x, legLx, 11)
  r.legR.rotation.x = k(r.legR.rotation.x, legRx, 11)
  r.legL.rotation.z = k(r.legL.rotation.z, legLz, 9)
  r.legR.rotation.z = k(r.legR.rotation.z, legRz, 9)

  // Left rifle arm: tracks stance, snaps up during missile lock, kicks hard on shot recoil
  const rec = f.recoil || 0
  let armLx = -0.08 + Math.sin(t * 1.4 + f.phase) * 0.04 - rec * 0.34
  let armLy = 0.06 * Math.sin(t * 0.9 + f.phase)
  let armLz = 0.08
  if (mode === 'lunge') { armLx = 0.58; armLy = -0.26; armLz = 0.24 }
  else if (mode === 'warn') { armLx = 0.22; armLy = -0.22; armLz = 0.18 }
  else if (mode === 'stagger') { armLx = 0.72; armLy = -0.18; armLz = 0.34 }
  r.armL.rotation.x = k(r.armL.rotation.x, armLx, 18)
  r.armL.rotation.y = k(r.armL.rotation.y, armLy, 10)
  r.armL.rotation.z = k(r.armL.rotation.z, armLz, 10)
  r.armL.position.z = r.armL.userData.base.z - rec * 0.52

  // Right shield + beam saber arm: diagonal windup -> sweeping cleave -> shield guard!
  let armRx = 0.14 + Math.sin(t * 1.1 + f.phase) * 0.05
  let armRy = guarding ? -0.34 : 0
  let armRz = guarding ? -0.10 : 0
  let bladeScaleZ = 0.05
  let bladeOn = false
  if (mode === 'stagger') {
    armRx = 0.68; armRy = 0.25; armRz = -0.36
  } else if (f.swingT > 0) {
    // Dramatic outward-sweeping cleave clearing the torso cleanly
    armRx = 0.52; armRy = -0.22; armRz = 0.54
    bladeOn = true; bladeScaleZ = 1.0
  } else if (mode === 'warn') {
    // Overhead diagonal windup with igniting crimson saber
    armRx = -2.18; armRy = 0.42; armRz = -0.42
    bladeOn = true
    bladeScaleZ = Math.min(1, 0.25 + (1 - Math.max(0, f.vgT || 0) / 0.9) * 0.85)
  } else if (mode === 'lunge') {
    // Held back poised to cleave at high speed
    armRx = -1.55; armRy = 0.54; armRz = -0.46
    bladeOn = true; bladeScaleZ = 1.0
  } else if (mode === 'recover' && (f.vgT || 0) > 0.65) {
    armRx = 0.62; armRy = -0.48; armRz = 0.16
    bladeOn = true; bladeScaleZ = Math.max(0.1, ((f.vgT || 0) - 0.65) * 1.4)
  }
  const rRate = f.swingT > 0 ? 28 : mode === 'lunge' ? 16 : 10
  r.armR.rotation.x = k(r.armR.rotation.x, armRx, rRate)
  r.armR.rotation.y = k(r.armR.rotation.y, armRy, rRate)
  r.armR.rotation.z = k(r.armR.rotation.z, armRz, rRate)
  if (r.blade) {
    r.blade.visible = bladeOn
    // Grow blade cleanly forward along local Z out of the gauntlet hilt
    const curZ = r.blade.scale.z
    r.blade.scale.set(1, 1, bladeOn ? k(curZ, bladeScaleZ, 18) : 0.05)
  }
}

function respawnFoe(f) {
  f.respawn = 0
  f.o.visible = true
  f.o.position.copy(f.home)
  f.aiPos.copy(f.home)
  f.offset.set(0, 0, 0)
  f.hp = f.maxHp
  f.acs = f.staggerT = f.staggerImmuneT = f.dpsWindowT = f.voidWeakenT = 0
  f.volatile = false
  f.sniperLock = f.missileLock = f.dashWarnT = f.dashLungeT = f.burstLeft = 0
  f.vgMode = ''; f.vgT = 0; f.swingT = 0
  f.charge.visible = false
  if (f.shieldMesh) {
    f.shieldMesh.visible = true
    f.shield = f.kind === 'boss' ? 0 : 1
  }
  if (f.weakpoint) {
    f.weakpoint.visible = true
    f.weakBroken = false
    f.weakHp = reactorHp(f.maxHp)
  }
  if (f.kind === 'boss') { f.bossPhase = 1; f.bossEscorts = false }
}

// ============================================================================
// CURATED DIVISION-2 / DESTINY-2 TACTICAL ENCOUNTERS (ZERO MOB SPAM!)
// Each sector holds 1-2 tight, spaced 2-unit fireteams with clear counterplay.
// ============================================================================
// 1. Starter Canyon (OP 01 — Clean, Breathable Onboarding!):
//    Encounter A (z=-225): ONLY 2 light Scout Hunters clearly silhouetted ahead after catapult launch!
//    Encounter B (z=-320, separate northern dam approach): 1 Gunship + 1 Aegis Weaver tactical duo!
spawnFoe({ kind: 'hunter', region: 'canyon', home: V(-12, 16, -222), hpBase: 8, orbitR: 7, bob: 2.5 })
spawnFoe({ kind: 'hunter', region: 'canyon', home: V(14, 18, -240), hpBase: 8, orbitR: 7, bob: 2.5 })
spawnFoe({ kind: 'gunship', region: 'canyon', home: V(12, 26, -318), hpBase: 36, scale: 2.0, orbitR: 16, bob: 3.5 })
spawnFoe({ kind: 'aegis_weaver', region: 'canyon', home: V(-12, 30, -330), hpBase: 16, scale: 1.35, orbitR: 14, bob: 3.5 })
// 2. Sunken Shipyard Cove (OP 02 — Warship + Shield Support Duo)
spawnFoe({ kind: 'cruiser', region: 'shipyard', home: V(312, 48, -172), hpBase: 140, scale: 3.20, orbitR: 22, bob: 4 })
spawnFoe({ kind: 'aegis_weaver', region: 'shipyard', home: V(290, 52, -158), hpBase: 26, scale: 1.4, orbitR: 16, bob: 4 })
// 3. Crystal Quarry Caldera (OP 03 — Siege Mortar + Sniper Spotter Duo)
spawnFoe({ kind: 'artillery_barge', region: 'quarry', home: V(-310, 48, -182), hpBase: 82, scale: 2.2, orbitR: 18, bob: 4 })
spawnFoe({ kind: 'sniper', region: 'quarry', home: V(-334, 42, -198), hpBase: 20, scale: 1.35, orbitR: 12, bob: 3 })
// 4. Windspire Alpine Ridge (OP 04 — High-Altitude Cruiser + Sniper)
spawnFoe({ kind: 'cruiser', region: 'skyline', home: V(32, 146, -372), hpBase: 142, scale: 3.25, orbitR: 24, bob: 4 })
spawnFoe({ kind: 'sniper', region: 'skyline', home: V(-64, 134, -372), hpBase: 22, scale: 1.35, orbitR: 16, bob: 4 })
// 5. SE Crimson Arch Reef (Side Sector — Gunship + Ace Interceptor Duo)
spawnFoe({ kind: 'gunship', region: 'reef', home: V(272, 26, 174), hpBase: 48, scale: 2.1, orbitR: 18, bob: 4 })
spawnFoe({ kind: 'interceptor', region: 'reef', home: V(244, 22, 148), hpBase: 18, scale: 1.25, orbitR: 22, bob: 5 })
// 6. SW Twin-Falls Highland Basin (Side Sector — Melee Rival Duelists)
spawnFoe({ kind: 'vanguard', region: 'highland', home: V(-234, 56, 122), hpBase: 64, scale: 2.3, orbitR: 16, bob: 4 })
spawnFoe({ kind: 'berserker', region: 'highland', home: V(-210, 52, 148), hpBase: 28, scale: 1.32, orbitR: 16, bob: 4 })
// 7. Fortress AA Turrets (ONLY on heavy late-game fortresses — NEVER cluttering starter zones!)
for (const ts of sandbox.turrets) {
  if (ts.region === 'citadel' || ts.region === 'badlands') {
    spawnFoe({ kind: 'turret', region: ts.region, home: V(ts.x, ts.y, ts.z), hpBase: 32, scale: 1.75, orbitR: 0, bob: 0 })
  }
}
// 8. Northern Citadel (OP 05 — Lone Gatekeeper Vanguard + Final Raid Boss!)
spawnFoe({ kind: 'vanguard', region: 'citadel', home: V(-44, 68, -578), hpBase: 68, scale: 2.35, orbitR: 18, bob: 4 })
const boss = spawnFoe({ kind: 'boss', region: 'citadel', home: V(0, 74, -662), hpBase: 310, scale: 4.35, orbitR: 30, bob: 7 })
// 9. SECTOR 08 — Far-East Archipelago (OP 06 — Dreadnought Cruiser + Weaver + Interceptor)
spawnFoe({ kind: 'cruiser', region: 'archipelago', home: V(715, 58, -250), hpBase: 150, scale: 3.30, orbitR: 30, bob: 5 })
spawnFoe({ kind: 'aegis_weaver', region: 'archipelago', home: V(730, 62, -238), hpBase: 32, scale: 1.48, orbitR: 20, bob: 4 })
spawnFoe({ kind: 'interceptor', region: 'archipelago', home: V(585, 42, -205), hpBase: 20, scale: 1.28, orbitR: 26, bob: 5 })
// 10. SECTOR 09 — Far-West Obsidian Badlands (OP 07 — Artillery Barge + Vanguard + Sniper)
spawnFoe({ kind: 'artillery_barge', region: 'badlands', home: V(-620, 114, -420), hpBase: 92, scale: 2.30, orbitR: 22, bob: 4 })
spawnFoe({ kind: 'vanguard', region: 'badlands', home: V(-540, 108, -365), hpBase: 70, scale: 2.40, orbitR: 20, bob: 4 })
spawnFoe({ kind: 'sniper', region: 'badlands', home: V(-765, 136, -540), hpBase: 24, scale: 1.38, orbitR: 16, bob: 4 })
// 11. SECTOR 10 — North-East Orbital Crash Trench (OP 08 — Carrier + Cruiser + Weaver + Dreadnought)
spawnFoe({ kind: 'carrier', region: 'trench', home: V(345, 92, -1155), hpBase: 175, scale: 3.35, orbitR: 30, bob: 5 })
spawnFoe({ kind: 'cruiser', region: 'trench', home: V(240, 82, -1010), hpBase: 150, scale: 3.25, orbitR: 26, bob: 5 })
spawnFoe({ kind: 'aegis_weaver', region: 'trench', home: V(320, 96, -1135), hpBase: 34, scale: 1.50, orbitR: 20, bob: 4 })
// 12. V2.0 EXPANSION — Frontier Dreadnought Flagships & Rival Valkyrie Ace Mechas!
spawnFoe({ kind: 'dreadnought', region: 'archipelago', home: V(835, 84, -360), hpBase: 245, scale: 3.65, orbitR: 34, bob: 5 })
spawnFoe({ kind: 'dreadnought', region: 'trench', home: V(435, 112, -1240), hpBase: 270, scale: 3.85, orbitR: 36, bob: 5 })
spawnFoe({ kind: 'valkyrie_ace', region: 'skyline', home: V(-18, 154, -408), hpBase: 58, scale: 1.85, orbitR: 28, bob: 6 })
spawnFoe({ kind: 'valkyrie_ace', region: 'badlands', home: V(-675, 128, -468), hpBase: 66, scale: 1.92, orbitR: 30, bob: 6 })
spawnFoe({ kind: 'valkyrie_ace', region: 'trench', home: V(395, 108, -1195), hpBase: 72, scale: 1.98, orbitR: 30, bob: 6 })

// 12 Glowing 3D Aerial Accelerator Boost Rings spanning the 2.5km open world!
const boostRingSpecs = [
  [0, 32, -145, 0], [155, 42, -165, -0.75], [-165, 44, -172, 0.72], [8, 92, -310, 0.08],
  [210, 34, 85, 0.95], [-185, 48, 72, -0.88], [0, 72, -515, 0], [495, 52, -210, -1.25],
  [680, 68, -285, -0.95], [-475, 92, -315, 0.85], [165, 86, -830, -0.35], [320, 102, -1095, -0.45],
]
const boostRingGeo = new T.TorusGeometry(9.2, 0.58, 10, 32)
const boostRingInnerGeo = new T.TorusGeometry(7.6, 0.24, 8, 24)
const boostRingMat = new T.MeshBasicMaterial({ color: 0x3ef8ff, transparent: true, opacity: 0.92, blending: T.AdditiveBlending, depthWrite: false })
const boostRingGoldMat = new T.MeshBasicMaterial({ color: 0xffcf38, transparent: true, opacity: 0.88, blending: T.AdditiveBlending, depthWrite: false })
const boostRings = boostRingSpecs.map(([rx, ry, rz, ryaw]) => {
  const g = group(scene, rx, ry, rz)
  g.rotation.y = ryaw
  const outer = add(g, new T.Mesh(boostRingGeo, boostRingMat)); outer.layers.set(1)
  const inner = add(g, new T.Mesh(boostRingInnerGeo, boostRingGoldMat)); inner.layers.set(1)
  return { o: g, outer, inner, pos: V(rx, ry, rz), cd: 0 }
})

// Dynamic Storm Weather 3D Sky Lightning Bolts!
let stormBoltT = 2.8
const stormBolts = []
function spawnStormLightning() {
  const ang = rnd() * pi * 2, dist = 120 + rnd() * 260
  const bx = pos.x + sin(ang) * dist, bz = pos.z + cos(ang) * dist
  const by0 = max(12, sampleFloor(bx, bz))
  const pts = []
  let cx = bx, cz = bz
  for (let i = 0; i <= 9; i++) {
    const u = i / 9
    if (i > 0 && i < 9) { cx += (rnd() - 0.5) * 28; cz += (rnd() - 0.5) * 28 }
    pts.push(V(cx, by0 + u * 235, cz))
  }
  const geo = new T.BufferGeometry().setFromPoints(pts)
  const mat = new T.LineBasicMaterial({ color: 0x8ef8ff, transparent: true, opacity: 1.0, blending: T.AdditiveBlending })
  const line = new T.Line(geo, mat); line.layers.set(1); scene.add(line)
  vfx.triggerLight(V(bx, by0 + 80, bz), 0x7ef2ff, 4.5)
  stormBolts.push({ line, mat, life: 0.32, maxLife: 0.32 })
}

// 7 Grounded Regional Signal Relays (4 Act I Inner Basin + 3 Act II Outer Frontier!)
const relays = (sandbox.relays || RELAY_SITES).map(s => {
  const o = group(scene, s.x, s.y, s.z)
  const m = add(o, new T.Mesh(props.geometries.relay, props.mat)); m.layers.set(1)
  const cleared = state.relaysCleared.includes(s.id)
  const beam = add(o, new T.Mesh(beamGeo, cleared ? cyanBeamMat : redBeamMat), 0, 70, 0); beam.layers.set(1)
  return { id: s.id, region: s.region, act: s.act || 1, name: s.name, o, beam, hp: cleared ? 0 : (s.act === 2 ? 18 : 12), maxHp: s.act === 2 ? 18 : 12, cleared, locked: false, lockdownDone: false, hackProg: 0, hitFlash: 0 }
})
const innerRelays = relays.filter(r => r.act !== 2)
const innerRemaining = () => innerRelays.reduce((n, r) => n + Number(!r.cleared), 0)
const hackBeam = vfx.createBeamHandle(0x52ffff, 0.24)

// 8 Hidden Exploration Relic Vault Shrines (glowing golden monoliths with sky-beams & permanent passive stat buffs!)
const relicCoreGeo = new T.OctahedronGeometry(2.2, 0)
const relicRingGeo = new T.TorusGeometry(3.8, 0.26, 8, 24)
const relicBeamGeo = new T.CylinderGeometry(0.42, 0.95, 115, 8, 1, true)
const relicGoldMat = new T.MeshBasicMaterial({ color: 0xffd24a })
const relicRingMat = new T.MeshBasicMaterial({ color: 0xffe484, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false })
const relicBeamMat = new T.MeshBasicMaterial({ color: 0xffc83d, transparent: true, opacity: 0.24, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
const relicVaults = RELIC_VAULTS.map(rv => {
  const gy = max(rv.y, terrainHeight(rv.x, rv.z) + 5.2)
  const o = group(scene, rv.x, gy, rv.z)
  const core = add(o, new T.Mesh(relicCoreGeo, relicGoldMat)); core.layers.set(1)
  const ring = add(o, new T.Mesh(relicRingGeo, relicRingMat)); ring.layers.set(1)
  const beam = add(o, new T.Mesh(relicBeamGeo, relicBeamMat), 0, 56, 0); beam.layers.set(1)
  const found = (state.relicsFound || []).includes(rv.id)
  o.visible = !found
  return { ...rv, y: gy, o, core, ring, found }
})

// Physical 3D Magnet Salvage Drops (Alloy Shards, Plasma Core Crystals & Nano-Repair Kits!)
const lootDrops = []
const lootShardGeo = new T.OctahedronGeometry(0.75, 0)
const lootGoldMat = new T.MeshBasicMaterial({ color: 0xffcf33 })
const lootCyanMat = new T.MeshBasicMaterial({ color: 0x42f8ff })
const lootHealMat = new T.MeshBasicMaterial({ color: 0x46ff96 })
function spawnPhysicalLoot(origin, alloyAmt, coreAmt = 0, healAmt = 0) {
  const shardCount = min(6, max(2, Math.round(alloyAmt / 28)))
  const perShard = max(6, Math.round(alloyAmt / shardCount))
  for (let i = 0; i < shardCount; i++) {
    const m = add(scene, new T.Mesh(lootShardGeo, lootGoldMat), origin.x, origin.y, origin.z)
    m.layers.set(1)
    lootDrops.push({ o: m, kind: 'alloy', val: perShard, v: V((rnd() - 0.5) * 28, 10 + rnd() * 14, (rnd() - 0.5) * 28), age: 0, life: 24 })
  }
  if (coreAmt > 0) {
    const m = add(scene, new T.Mesh(lootShardGeo, lootCyanMat), origin.x, origin.y, origin.z)
    m.scale.setScalar(1.55); m.layers.set(1)
    lootDrops.push({ o: m, kind: 'core', val: coreAmt, v: V((rnd() - 0.5) * 18, 16 + rnd() * 10, (rnd() - 0.5) * 18), age: 0, life: 30 })
  }
  if (healAmt > 0 && hp < stats.maxHp * 0.92) {
    const m = add(scene, new T.Mesh(lootShardGeo, lootHealMat), origin.x, origin.y, origin.z)
    m.scale.setScalar(1.3); m.layers.set(1)
    lootDrops.push({ o: m, kind: 'heal', val: healAmt, v: V((rnd() - 0.5) * 22, 12 + rnd() * 10, (rnd() - 0.5) * 22), age: 0, life: 24 })
  }
}

// 14 Grounded High-Purity Crystal Clusters
const crystals = CRYSTAL_SITES.map(s => {
  const o = group(scene, s.x, s.y, s.z)
  o.scale.setScalar(1.35)
  const m = add(o, new T.Mesh(props.geometries.crystal, props.mat)); m.layers.set(1)
  const mined = state.crystalsMined.includes(s.id)
  o.visible = !mined
  return { id: s.id, region: s.region, o, hp: 3, mined }
})

// 16 Black-Box Supply Caches
const pickups = CACHE_SITES.map((s, i) => {
  const o = group(scene, s.x, s.y, s.z)
  const pm = add(o, new T.Mesh(props.geometries.pod, props.mat)); pm.layers.set(1)
  const opened = state.cachesOpened.includes(s.id)
  o.visible = !opened
  o.userData = { baseY: s.y, id: s.id, index: i }
  return o
})

// ============================================================================
// GAMEPLAY STATE: Overdrive, Style Rank, Bounties, Speed Trials, Hitstop!
// ============================================================================
let mag = stats.magSize, reserve = stats.reserveMax, loading = 0, pods = state.cachesOpened.length, heat = 0, combo = 0
let yaw = 0, pitch = -0.126, roll = 0, slash = 0, slashCombo = 0, slashDur = SWING, comboWindow = 0, fire = 0, hp = stats.maxHp, en = stats.maxEn
let shield = stats.maxShield, shieldHitTimer = 0, shieldWasZero = false, shieldRegening = false
const slashWaves = []
let photoMode = false, photoYaw = 0, photoPitch = 0.16, photoDist = 11.5, photoDrag = false, photoLastX = 0, photoLastY = 0
let styleSReported = false
let active = false, hit = 0, flash = 0, exhausted = false, boost = false, dt = 0, t = 0
let scanCool = 0, scanMarkTime = 0, scanAnim = 0, lungeTime = 0, lungeDir = V(), lungeTarget = null, recallTimer = 0
let missileCool = 0, shake = 0, combatMode = 'gun', activeSlot = 1, hitstop = 0
const slotAmmo = { 1: null, 2: null }
const slashHitSet = new Set()
let overdriveCharge = 25, overdriveTime = 0, styleScore = 0, empCharge = 0
// Division 2 × Destiny 2 Buildcraft Runtime Buffs & Status State!
let strikerStacks = 0, strikerDecayT = 0
let roninStepT = 0
let iaidoStacks = 0, iaidoDecayT = 0
let paleGhostBuff = 0
let solarisHitCount = 0
let aegisHeartCd = 0
let arcPulseTickT = 0
const storyCommQueue = []

function queueStoryComms(lines, chId = 0) {
  if (!Array.isArray(lines) || !lines.length) return
  if (!state.storyLog) state.storyLog = []
  for (const ln of lines) {
    const ch = STORY_CHARACTERS[ln.who] || STORY_CHARACTERS.linlan
    const formatted = `${ch.name}：${ln.text}`
    storyCommQueue.push({ text: formatted, dur: 7.2, knock: ln.knock })
    if (!state.storyLog.some(e => e.text === ln.text)) {
      state.storyLog.push({ who: ln.who, text: ln.text, ch: chId })
      if (state.storyLog.length > 48) state.storyLog.shift()
    }
  }
  saveProgress(state)
}

// Destiny 2 Style Orbiting Resonance Shield Orbs (Non-Mob-Spam Tactical Boss & Relay Mechanic!)
const resonanceOrbs = []
const resOrbGeo = new T.OctahedronGeometry(1.55, 0)
const resOrbMat = new T.MeshBasicMaterial({ color: 0xffd240 })
const resOrbHaloGeo = new T.TorusGeometry(2.35, 0.14, 8, 20)
const resOrbHaloMat = new T.MeshBasicMaterial({ color: 0x48f6ff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false })

function clearOwnerOrbs(owner) {
  for (let i = resonanceOrbs.length - 1; i >= 0; i--) {
    if (resonanceOrbs[i].owner === owner) {
      if (resonanceOrbs[i].beam) resonanceOrbs[i].beam.dispose()
      scene.remove(resonanceOrbs[i].o)
      resonanceOrbs.splice(i, 1)
    }
  }
}

function spawnResonanceOrbs(owner, ownerKind, count = 2, radius = 18) {
  clearOwnerOrbs(owner)
  const hpEach = ownerKind === 'relay' ? Math.max(4, stats.weaponDmg * 2.2) : Math.max(6, stats.weaponDmg * (owner.kind === 'boss' ? 3.2 : 2.5))
  for (let i = 0; i < count; i++) {
    const g = group(scene)
    const core = add(g, new T.Mesh(resOrbGeo, resOrbMat)); core.layers.set(1)
    const halo = add(g, new T.Mesh(resOrbHaloGeo, resOrbHaloMat)); halo.layers.set(1)
    const beam = vfx.createBeamHandle(0xffcf38, 0.24)
    const ang = (i / count) * pi * 2
    const origin = owner.o.position
    g.position.set(origin.x + cos(ang) * radius, origin.y + 4, origin.z + sin(ang) * radius)
    resonanceOrbs.push({ o: g, halo, beam, owner, ownerKind, ang, radius, speed: 1.05 + (i % 2) * 0.25, hp: hpEach, maxHp: hpEach, alive: true })
  }
}

function hitResonanceOrb(orb, dmg) {
  if (!orb.alive) return
  orb.hp -= dmg
  sfx.crystalHit(false)
  burst(orb.o.position, '#ffdf48', 8, 'spark')
  vfx.spawnImpactFlare(orb.o.position, 0xffdf48, 1.35)
  if (orb.hp <= 0) {
    orb.alive = false
    if (orb.beam) orb.beam.dispose()
    scene.remove(orb.o)
    const idx = resonanceOrbs.indexOf(orb)
    if (idx >= 0) resonanceOrbs.splice(idx, 1)
    sfx.crystalHit(true)
    shockwave(orb.o.position, '#ffdf48', 110, 0.42)
    burst(orb.o.position, '#52ffff', 16, 'spark')
    const left = resonanceOrbs.filter(o => o.owner === orb.owner && o.alive).length
    if (left > 0) {
      callout(orb.o.position, `还剩 ${left} 个护盾节点`, '#ffdf48', 19)
    } else if (orb.ownerKind === 'relay') {
      orb.owner.locked = false
      callout(orb.owner.o.position.clone().add(V(0, 6, 0)), '护盾节点已全部击破', '#52ffff', 22)
      purifyRelay(orb.owner, true)
    } else {
      const f = orb.owner
      f.resImmune = false
      f.shield = 0; if (f.shieldMesh) f.shieldMesh.visible = false
      f.dpsWindowT = f.kind === 'boss' ? 6.2 : 5.6
      f.staggerT = max(f.staggerT, 3.4)
      f.staggerImmuneT = 9.0
      if (f.beam) f.beam.hide()
      f.bossLaserWarn = 0; f.bossLaserT = 0
      hitstop = max(hitstop, 0.06)
      shake = max(shake, 0.85)
      sfx.staggerBreak()
      shockwave(f.o.position, '#ffdf48', 180, 0.56)
      vfx.triggerLight(f.o.position, 0xffdf48, 3.2)
      const multTxt = f.kind === 'boss' ? '2.0×' : '1.85×'
      callout(f.o.position.clone().add(V(0, 6, 0)), `护盾已破，伤害 ${multTxt}`, '#ffdf48', 24)
      showBanner('护盾已破', `现在攻击，伤害 ${multTxt}`, `加成持续 ${f.dpsWindowT.toFixed(1)} 秒`, 2.6)
    }
  }
}

function updateResonanceOrbs() {
  for (let i = resonanceOrbs.length - 1; i >= 0; i--) {
    const orb = resonanceOrbs[i]
    const valid = orb.ownerKind === 'relay' ? !orb.owner.cleared : (orb.owner.o.visible && orb.owner.dying <= 0)
    if (!orb.alive || !valid) {
      if (orb.beam) orb.beam.dispose()
      scene.remove(orb.o)
      resonanceOrbs.splice(i, 1)
      continue
    }
    orb.ang += dt * orb.speed
    const ctr = orb.owner.o.position
    orb.o.position.set(ctr.x + cos(orb.ang) * orb.radius, ctr.y + 3.5 + sin(t * 2.6 + orb.ang) * 2.4, ctr.z + sin(orb.ang) * orb.radius)
    orb.o.rotation.y = t * 2.8 + orb.ang
    orb.halo.rotation.x = t * 3.4
    orb.beam.set(orb.o.position, ctr, 1.0)
  }
}

// Destiny 2 Elemental Status Triggers (ARC Jolt / SOLAR Ignition / VOID Weaken & Volatile!)
function triggerArcJolt(origin, baseDmg, excludeFoe = null) {
  let jumps = 0
  for (const f of foes) {
    if (!f.o.visible || f.dying > 0 || f === excludeFoe || jumps >= 3) continue
    if (f.o.position.distanceTo(origin) < 32) {
      jumps++
      if (f.shield > 0) { f.shield = 0; if (f.shieldMesh) f.shieldMesh.visible = false }
      vfx.spawnRailBeam(origin, f.o.position, 0x46f0ff)
      vfx.spawnImpactFlare(f.o.position, 0x46f0ff, 1.5)
      wound(f, baseDmg * 0.72 * (stats.skillDmgMul || 1), 'arc_jolt')
    }
  }
  if (jumps > 0) {
    shockwave(origin, '#46f0ff', 105, 0.36)
    callout(origin.clone().add(V(0, 4, 0)), `⚡ 连锁闪电 ×${jumps}`, '#52f8ff', 18)
  }
}

function triggerSolarIgnition(origin, baseDmg) {
  spawnExplosion(origin, 1.65)
  shockwave(origin, '#ff8a2e', 148, 0.48)
  vfx.triggerLight(origin, 0xff8a2e, 2.8)
  sfx.explode(1.05, 'missile', spatialPan(origin))
  callout(origin.clone().add(V(0, 5, 0)), '火焰爆炸', '#ffaa38', 21)
  for (const f of foes) {
    if (!f.o.visible || f.dying > 0) continue
    const d = f.o.position.distanceTo(origin)
    if (d < 24) wound(f, baseDmg * (1 - d / 34) * (stats.skillDmgMul || 1), 'solar_ign')
  }
}

function applyVoidWeaken(f, dur = 6.0, volatile = false) {
  if (!f || !f.o.visible || f.dying > 0) return
  const fresh = (f.voidWeakenT || 0) <= 0.1
  f.voidWeakenT = max(f.voidWeakenT || 0, dur)
  if (volatile) f.volatile = true
  if (fresh) {
    shockwave(f.o.position, '#c26cff', 72, 0.32)
    callout(f.o.position.clone().add(V(0, 3.2, 0)), volatile ? '已削弱，继续攻击可引爆' : '目标受到的伤害 +25%', '#d482ff', 17)
  }
}
let wingCool = 0, wingFireCool = 0, wingShotSide = 1, orbitalCool = 0
let hackingRelay = null, hackTickAccum = 0
let activeChoice = null, choiceFired = new Set()
let cineFocusT = 0, cineFocusDur = 3.0, cineFocusPos = V()
const bossIntroEl = $('boss-intro')
let bossIntroTimer = null
const tacticalEl = $('tactical-choice')
const missiles = []
let radioOverride = '', radioTimer = 0, openingSent = false, lastRegionId = '', nearHub = false
const currentPhase = () => innerRemaining() ? 1 : damCleared(state) ? 3 : 2
let missionPhase = currentPhase(), runTime = 0, runKills = 0, victoryTimer = 0, victoryOpen = false
const firedComms = new Set()
let activeEvent = null, nextEventTimer = 55
let activeBounty = null
let activeTrial = null
let activeArena = null
let weatherClock = 0
let activeMoodId = state.weatherMode === 'auto' ? 'dusk' : (WEATHER_MOODS[state.weatherMode] ? state.weatherMode : 'dusk')
const WATERFALL_POINTS = [V(-20, 10, -73), V(-17, 12, -206), V(-17, 12, -363), V(-222, 24, 136), V(0, 18, -640)]

const trialGates = createTrialGates(scene)

// 3 Safe Non-Hostile South Bay Live-Fire Training Target Buoys (calm weapons/melee practice before Canyon!)
const trainingTargets = []
const trainCoreGeo = new T.OctahedronGeometry(1.75, 0)
const trainRingGeo = new T.TorusGeometry(2.8, 0.16, 8, 24)
const trainCoreMat = new T.MeshBasicMaterial({ color: 0xffcf40 })
const trainRingMat = new T.MeshBasicMaterial({ color: 0x42f4ff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false })
const TRAIN_SPOTS = [
  { id: 'tr_1', name: '训练靶机 01', x: -16, y: 28, z: 102 },
  { id: 'tr_2', name: '训练靶机 02', x: 16,  y: 26, z: 92 },
  { id: 'tr_3', name: '训练靶机 03', x: 0,   y: 30, z: 62 },
]
for (const ts of TRAIN_SPOTS) {
  const g = group(scene, ts.x, ts.y, ts.z)
  const core = add(g, new T.Mesh(trainCoreGeo, trainCoreMat)); core.layers.set(1)
  const ring = add(g, new T.Mesh(trainRingGeo, trainRingMat)); ring.layers.set(1)
  trainingTargets.push({ ...ts, o: g, ring, hp: 3.5, maxHp: 3.5, alive: true })
}
let trainingCleared = 0
function hitTrainingTarget(tt, dmg) {
  if (!tt.alive) return
  tt.hp -= dmg
  sfx.crystalHit(false)
  burst(tt.o.position, '#ffdf48', 8, 'spark')
  vfx.spawnImpactFlare(tt.o.position, 0x42f4ff, 1.3)
  if (tt.hp <= 0) {
    tt.alive = false
    tt.o.visible = false
    trainingCleared++
    sfx.crystalHit(true)
    shockwave(tt.o.position, '#52ffff', 95, 0.40)
    burst(tt.o.position, '#ffcf40', 16, 'spark')
    awardLoot(tt.o.position, 35, 0, `击落${tt.name}`, 25)
    if (trainingCleared === 1) {
      dispatchOnce('guide_target', '影隼：「打中了！按住 E 锁定，松开发射。Q 闪避，Tab 扫描，G 开机库。」', null, 9.0, 'falcon')
    } else if (trainingCleared === TRAIN_SPOTS.length) {
      showBanner('试飞完成', '三架靶机都打下来了', '穿过前方的石拱门，去断谷查看求救信号', 3.4)
    }
  }
}

const pos = rig.position, keys = {}, tapped = new Set(), vel = V(), crossed = new Set(state.ringsCleared), shots = [], particles = [], waves = [], callouts = []
// Spawn peacefully on the Motherport Floating Carrier Runway Deck (z=+206, y=49) facing North toward South Bay & Canyon Sea-Gate!
pos.set(0, 49.0, 206)
wingman.position.copy(pos).add(V(-4.2, 1.8, -3.5))
const forward = () => V(0, 0, -1).applyQuaternion(rig.quaternion)
const follow = followCamera(world)

function snapToSpawn(x, y, z, newYaw = 0, newPitch = -0.10) {
  // A hangar opened during launch, recall or a lunge must not yank the
  // pilot back to the old location when the simulation resumes.
  launchCineT = execAnimT = cineFocusT = killSlowT = dodgeSlowT = recallTimer = lungeTime = hitstop = 0
  lungeTarget = null
  overdriveTime = roninStepT = slash = roll = 0
  exhausted = false
  if (hackingRelay) { hackingRelay = null; hackBeam.hide() }
  setCineBars(false)
  pos.set(x, y, z)
  vel.set(0, 0, 0)
  yaw = newYaw; pitch = newPitch
  rig.rotation.set(pitch, yaw, 0, 'YXZ')
  rig.updateMatrixWorld(true)
  const right = V(1, 0, 0).applyQuaternion(rig.quaternion), up = V(0, 1, 0).applyQuaternion(rig.quaternion), fwd = forward()
  wingman.position.copy(pos).addScaledVector(right, -4.0).addScaledVector(up, 1.7).addScaledVector(fwd, 3.2)
  wingman.lookAt(wingman.position.clone().add(fwd))
  sample(body); sample(body)
  follow(cam, rig, 1.0)
  nearCamera = false
}

// ============================================================================
// OVERLAYS, BANNERS, ACHIEVEMENTS, WEATHER & AUDIO
// ============================================================================
const launchEl = $('launch'), victoryEl = $('victory'), bannerEl = $('phase-banner'), achEl = $('ach-toast')
let bannerT = null, achTimer = null
const achQueue = []

function showBanner(tag, title, sub = '', dur = 3.2) {
  if (!bannerEl) return
  $('msg').textContent = '' // Prevent toast/banner visual overlap!
  bannerEl.querySelector('span').textContent = tag
  bannerEl.querySelector('b').textContent = title
  bannerEl.querySelector('small').textContent = sub
  bannerEl.classList.add('show')
  clearTimeout(bannerT); bannerT = setTimeout(() => bannerEl.classList.remove('show'), dur * 1000)
}

function drainAchToast() {
  if (!achEl || achTimer || !achQueue.length) return
  const ach = achQueue.shift()
  achEl.querySelector('span').textContent = ach.bannerTag || '获得新勋章'
  achEl.querySelector('b').textContent = `★ ${ach.zh}`
  achEl.querySelector('small').textContent = `${ach.desc} · +${ach.reward.alloy} 合金 +${ach.reward.cores} 晶核`
  achEl.classList.add('show')
  achTimer = setTimeout(() => {
    achEl.classList.remove('show')
    achTimer = setTimeout(() => { achTimer = null; drainAchToast() }, 360)
  }, 3800)
}

function reportContract(type, amount = 1) {
  const doneList = advanceContract(state, type, amount)
  if (!doneList.length) return
  if (!state.career) state.career = {}
  for (const ct of doneList) {
    state.career.contractsDone = (state.career.contractsDone || 0) + 1
    state.alloy += ct.alloy
    state.cores += ct.cores
    state.career.totalAlloyEarned = (state.career.totalAlloyEarned || 0) + ct.alloy
    addXP(ct.xp)
    achQueue.push({
      bannerTag: '委托完成',
      zh: ct.zh,
      desc: '已接到新委托',
      reward: { alloy: ct.alloy, cores: ct.cores },
    })
  }
  saveProgress(state)
  sfx.contractComplete()
  drainAchToast()
}

function applyPlayerDamage(rawDmg, hitPos = pos) {
  const bulwarkBonus = (stats.bulwark3 && shield > 0) ? 0.18 : 0
  const effResist = min(0.78, stats.dmgResist + bulwarkBonus)
  const dmg = Math.round(rawDmg * (stats.enemyDmgMul || 1) * (1 - effResist))
  // Push 360-degree directional incoming threat arc relative to camera facing!
  if (hitPos && hitPos !== pos && hitPos.distanceToSquared(pos) > 0.25) {
    const invCam = cam.matrixWorldInverse
    const loc = hitPos.clone().applyMatrix4(invCam)
    damageArcs.push({ angle: Math.atan2(-loc.y, loc.x), alpha: 1.0 })
    if (damageArcs.length > 5) damageArcs.shift()
  }
  gamepad.rumble(0.7, 0.45, 160)
  shieldHitTimer = stats.shieldDelay
  shieldRegening = false
  if (shield > 0) {
    const absorb = min(shield, dmg)
    shield = max(0, shield - absorb)
    const spill = dmg - absorb
    vfx.spawnImpactFlare(hitPos, 0x42f4ff, 1.35)
    burst(hitPos, '#52f8ff', 7, 'spark')
    if (shield <= 0 && !shieldWasZero) {
      // Exotic Core: AEGIS HEART auto-triggers 28m EMP projectile clear + instant 48% shield restore!
      if (stats.exoticId === 'aegis_heart' && aegisHeartCd <= 0) {
        aegisHeartCd = 14.0
        shield = Math.round(stats.maxShield * 0.48)
        shieldWasZero = false
        sfx.shieldBreak()
        shockwave(pos, '#4cb4ff', 165, 0.46)
        vfx.triggerLight(pos, 0x4cb4ff, 2.6)
        callout(pos.clone().addScaledVector(forward(), 6), '应急护盾启动，已清除附近的子弹', '#52f8ff', 21)
        for (let si = shots.length - 1; si >= 0; si--) {
          if (shots[si].bad && shots[si].o.position.distanceTo(pos) < 30) { scene.remove(shots[si].o); shots.splice(si, 1) }
        }
        for (const f of foes) if (f.o.visible && f.dying <= 0 && f.o.position.distanceTo(pos) < 28) wound(f, stats.bladeDmg * 0.85, 'arc_jolt')
        return
      }
      shieldWasZero = true
      sfx.shieldBreakPlayer()
      shockwave(pos, '#42f4ff', 95, 0.36)
      callout(pos.clone().addScaledVector(forward(), 6), '护盾已破！', '#ff5278', 20)
    } else {
      sfx.shieldHit()
    }
    if (spill > 0) {
      hp = max(0, hp - spill)
      hit = 0.32; shake = max(shake, 0.55); motion.recoil(0.85, -0.55)
      styleScore = max(0, styleScore - 18)
      sfx.playerHit()
    } else {
      shake = max(shake, 0.25)
    }
  } else {
    hp = max(0, hp - dmg); hit = 0.36; shake = max(shake, 0.58); motion.recoil(0.85, -0.55)
    styleScore = max(0, styleScore - 22)
    vfx.spawnImpactFlare(hitPos, 0xff3a50, 1.3); burst(hitPos, '#f75c40', 8); sfx.playerHit()
  }
}

function checkAchievements() {
  if (!state.achievements) state.achievements = []
  let unlockedAny = false
  for (const ach of ACHIEVEMENT_DEFS) {
    if (state.achievements.includes(ach.id)) continue
    if (ach.check(state)) {
      state.achievements.push(ach.id)
      state.alloy += ach.reward.alloy || 0
      state.cores += ach.reward.cores || 0
      addXP(100)
      achQueue.push(ach)
      unlockedAny = true
    }
  }
  if (unlockedAny) {
    saveProgress(state)
    sfx.medalUnlock()
    drainAchToast()
    refreshLaunchOverlay()
  }
}

function getActiveMoodId() {
  if (state.weatherMode && state.weatherMode !== 'auto' && WEATHER_MOODS[state.weatherMode]) return state.weatherMode
  return MOOD_ORDER[Math.floor(weatherClock / 210) % MOOD_ORDER.length]
}

function cycleWeather() {
  const modes = ['auto', ...MOOD_ORDER]
  const cur = state.weatherMode || 'auto'
  const next = modes[(modes.indexOf(cur) + 1) % modes.length]
  state.weatherMode = next
  saveProgress(state)
  activeMoodId = getActiveMoodId()
  sfx.uiClick(true)
  const label = next === 'auto' ? `自动变化（当前为${WEATHER_MOODS[activeMoodId].zh}）` : `${WEATHER_MOODS[next].zh}`
  toast(`天气已切换为${label}`, 2.4)
}

function fmtTime(sec) { const s = Math.max(0, Math.floor(sec)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }
let selectedLaunchAct = null
function openStoryDossier() {
  const modal = $('story-modal'), body = $('sm-body')
  if (!modal || !body) return
  const clues = getStoryClues(state)
  const unlocked = clues.filter(c => c.unlocked).length
  body.innerHTML = `
    <p class="sm-tag">${STORY_ARC.tagline}</p>
    <div class="hg-sec-title"><span>断谷自由域与北岸三章独立战役 · 点击可直接出击</span><b>已收集物证 ${unlocked} / ${clues.length}</b></div>
    <div class="sm-acts">
      ${STORY_ARC.acts.map(a => {
        const st = getActStatus(state, a.id)
        const showEv = st.status === 'done' || a.id === 'freezone'
        return `<div class="sm-act" style="--accent:${a.color}">
          <div class="sm-act-top"><span>${a.code} · ${a.place}</span><b>${st.badge}</b></div>
          <h3>${a.title} · ${a.subtitle}</h3>
          <p>${a.hook}</p>
          <div class="sm-ev">${showEv ? (a.id === 'freezone' ? '◈ 模式说明：' : '◈ 已印证物证：') + a.evidence + '<br>▸ ' + a.nextLead : '🔒 通关本章后解锁对应物证与暗线关联'}</div>
          <button class="hg-btn sm ${st.status === 'active' ? 'buy' : 'equip'}" data-sm-go="${a.id}" style="align-self:flex-start;margin-top:4px">${a.kind === 'freezone' ? '▶ 进入断谷自由域' : st.status === 'active' ? '▶ 继续本章断点' : '▶ 直接出击本章'}</button>
        </div>`
      }).join('')}
    </div>
    <div class="hg-sec-title"><span>物证推理板 · 非流水线暗线拼图</span><b>${unlocked === clues.length ? '暗线已闭合' : '推进章节自动解锁'}</b></div>
    <div class="sm-clues">
      ${clues.map(c => `<div class="sm-clue ${c.unlocked ? 'on' : 'lock'}">
        <span>${c.code} · ${c.source}</span>
        <b>${c.unlocked ? '◈ ' + c.title : '🔒 未核实物证'}</b>
        <p>${c.unlocked ? c.text : c.lockedHint}</p>
      </div>`).join('')}
    </div>`
  body.querySelectorAll('[data-sm-go]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.smGo
      modal.hidden = true
      if (hangar.isOpen()) hangar.close()
      launchEl.hidden = true
      if (id === 'freezone') { $('btn-launch').click() }
      else { launchOperation(OPERATIONS[id], operationCheckpoint(state, id)) }
    }
  })
  modal.hidden = false
}
if ($('btn-sm-close')) $('btn-sm-close').onclick = () => { $('story-modal').hidden = true; sfx.uiClick(false) }

function refreshLaunchOverlay() {
  if (!launchEl) return
  const ch = getCurrentChapter(state)
  const rk = getPilotRank(state.xp || 0)
  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.standard
  const guided = getGuidedNextStep(state)
  const clues = getStoryClues(state)
  const clueCount = clues.filter(c => c.unlocked).length
  if (!selectedLaunchAct) selectedLaunchAct = guided.mode === 'operation' ? guided.opId : 'freezone'

  $('launch-threat').textContent = `威胁 ${state.threatLevel} 级 · ${diff.zh}`
  document.querySelectorAll('#launch-diffs [data-diff]').forEach(b => b.classList.toggle('active', b.dataset.diff === diff.id))
  const hasSave = (state.totalKills || 0) > 0 || (state.relaysCleared?.length || 0) > 0 || !!state.tutorialDone || Object.keys(state.operations || {}).length > 0
  const contBtn = $('btn-launch-story')
  if (contBtn) { contBtn.disabled = !hasSave; contBtn.style.opacity = hasSave ? '' : '.38'; contBtn.style.pointerEvents = hasSave ? '' : 'none' }
  const newBtn = $('btn-launch-new')?.querySelector('span')
  if (newBtn) newBtn.textContent = hasSave ? '✚ 新游戏（清空存档）' : '✚ 新游戏'
  if ($('ls-chapter')) $('ls-chapter').textContent = ch.id <= CHAPTERS.length ? ch.code : '自由探索'
  if ($('ls-rank')) $('ls-rank').textContent = rk.zh
  if ($('ls-arena')) $('ls-arena').textContent = `${state.arenaBestWave || 0} 波`
  if ($('ls-medals')) $('ls-medals').textContent = `${(state.achievements || []).length}/${ACHIEVEMENT_DEFS.length}`

  const selAct = STORY_ARC.acts.find(a => a.id === selectedLaunchAct)
  const selStatus = selAct ? getActStatus(state, selAct.id) : null
  if ($('lg-clues')) $('lg-clues').textContent = `物证 ${clueCount}/${clues.length}`
  if (selAct && selectedLaunchAct !== 'freezone') {
    const def = OPERATIONS[selAct.id]
    const cp = operationCheckpoint(state, selAct.id)
    if ($('lg-eyebrow')) $('lg-eyebrow').textContent = `${selAct.code} · ${selAct.place} · ${selStatus.badge}`
    if ($('lg-title')) $('lg-title').textContent = `${def.title}「${def.subtitle}」`
    if ($('lg-desc')) $('lg-desc').textContent = selStatus.status === 'done' ? `◈ 已核实：${selAct.evidence}` : selAct.hook
    if ($('btn-story-label')) $('btn-story-label').textContent = cp ? `▶ 继续游戏 · ${def.title}（第 ${cp.step + 1}/14 段）` : `▶ 继续游戏 · ${selAct.code} ${def.title}`
  } else {
    if ($('lg-eyebrow')) $('lg-eyebrow').textContent = guided.eyebrow
    if ($('lg-title')) $('lg-title').textContent = guided.title
    if ($('lg-desc')) $('lg-desc').textContent = guided.desc
    if ($('btn-story-label')) $('btn-story-label').textContent = hasSave ? `▶ 继续游戏 · ${guided.cta}` : '▶ 继续游戏'
  }

  const strip = $('launch-arc-strip')
  if (strip) {
    strip.innerHTML = STORY_ARC.acts.map(a => {
      const st = getActStatus(state, a.id)
      const isSel = selectedLaunchAct === a.id
      return `<button class="ts-act-pill ${st.status} ${isSel ? 'sel' : ''}" data-act="${a.id}" style="--accent:${a.color}">
        <span>${a.code}</span><b>${a.title}</b><small>${st.badge}</small>
      </button>`
    }).join('')
    strip.querySelectorAll('[data-act]').forEach(btn => {
      btn.onclick = () => {
        sfx.init(); sfx.uiClick(true)
        selectedLaunchAct = btn.dataset.act
        refreshLaunchOverlay()
      }
      btn.ondblclick = () => {
        const id = btn.dataset.act
        if (id === 'freezone') $('btn-launch').click()
        else { launchEl.hidden = true; launchOperation(OPERATIONS[id], operationCheckpoint(state, id)) }
      }
    })
  }
}
refreshLaunchOverlay()

function openVictory() {
  victoryOpen = true; active = false; boost = false; tapped.clear(); for (const k in keys) keys[k] = false
  if (document.pointerLockElement) document.exitPointerLock()
  // Compute Official S / A / B / C Operation Grade!
  const gradeScore = (runTime < 360 ? 35 : runTime < 600 ? 22 : 12) + min(35, runKills * 2) + min(20, (state.totalParries || 0) * 3 + (state.career?.perfectDodges || 0) * 3) + min(15, pods)
  const grade = gradeScore >= 72 ? 'S' : gradeScore >= 50 ? 'A' : gradeScore >= 32 ? 'B' : 'C'
  const bonusAlloy = grade === 'S' ? 280 : grade === 'A' ? 180 : grade === 'B' ? 100 : 60
  const bonusCores = grade === 'S' ? 3 : grade === 'A' ? 2 : 1
  state.alloy += bonusAlloy; state.cores += bonusCores
  if (!state.career) state.career = {}
  if (!state.career.fastestBossSec || runTime < state.career.fastestBossSec) state.career.fastestBossSec = Math.round(runTime)
  saveProgress(state)
  if ($('vic-grade')) $('vic-grade').textContent = grade
  if ($('vic-sub')) $('vic-sub').textContent = `这次获得 ${grade} 级评价，额外奖励 ${bonusAlloy} 合金和 ${bonusCores} 晶核。你可以继续探索，挑战重型指挥舰和无尽守卫战，也可以提高难度再玩一轮。`
  $('vic-threat').textContent = `威胁 ${state.threatLevel} 级`
  $('vic-time').textContent = fmtTime(runTime)
  $('vic-kills').textContent = String(runKills)
  $('vic-relays').textContent = `${relays.filter(r => r.cleared).length}/${relays.length}`
  $('vic-caches').textContent = `${pods}/${pickups.length}`
  victoryEl.hidden = false
}
$('btn-launch').onclick = () => {
  launchEl.hidden = true
  start()
  if (!launchCineDone) {
    launchCineDone = true
    launchCineT = 1.55
    launchBoomFired = false
    setCineBars(true, '从苍穹号起飞 · 断谷自由域')
    sfx.catapultLaunch()
    if (state.totalKills === 0 && (state.relaysCleared || []).length === 0) {
      setTimeout(() => {
        if (!operation && !hangar.isOpen() && launchEl.hidden) {
          showBanner('断谷自由域 · 启航指引', '沿前方航标摧毁中继塔', '按 [Shift] 加速 · [左键] 开火 · 随时按 [G] 打开机库进入北岸三章独立战役', 4.6)
          sayRadio('林岚舰长：「弹射正常。前方 220 米是断谷巡逻机与中继塔，先热身熟悉操控；想直接打北岸三章《七号线档案》，随时按 G 打开机库就能进。」', false, 6.5)
        }
      }, 1700)
    }
  }
  fx.requestPointerLock()?.catch(() => {})
}
if ($('btn-launch-story')) {
  $('btn-launch-story').onclick = () => {
    const guided = getGuidedNextStep(state)
    const opId = (selectedLaunchAct && selectedLaunchAct !== 'freezone') ? selectedLaunchAct : guided.opId
    if (selectedLaunchAct === 'freezone' || (!selectedLaunchAct && guided.mode === 'freezone')) { $('btn-launch').click(); return }
    const def = OPERATIONS[opId] || OPERATIONS.archive
    launchEl.hidden = true
    launchOperation(def, operationCheckpoint(state, def.id))
  }
}
if ($('btn-launch-new')) {
  $('btn-launch-new').onclick = () => {
    const hasSave = (state.totalKills || 0) > 0 || (state.relaysCleared?.length || 0) > 0 || !!state.tutorialDone || Object.keys(state.operations || {}).length > 0
    if (hasSave && !confirm('开始新游戏会清空当前存档（合金、装备、章节进度）。确定吗？')) return
    const diff = state.difficulty
    Object.assign(state, resetProgress())
    state.difficulty = diff
    saveProgress(state)
    restoreWorldProgress()
    for (const st of TUT_STEPS) st.done = false
    coachStep = null; launchCineDone = false
    selectedLaunchAct = null
    refreshLaunchOverlay()
    sfx.init(); sfx.uiClick(true)
    $('btn-launch').click()
  }
}
if ($('btn-launch-dossier')) {
  $('btn-launch-dossier').onclick = () => {
    sfx.init(); sfx.uiClick(true)
    openStoryDossier()
  }
}
if ($('btn-launch-hangar')) {
  $('btn-launch-hangar').onclick = () => {
    launchEl.hidden = true
    sfx.init()
    sfx.uiClick(true)
    openHangar('upgrades')
  }
}
if ($('btn-launch-settings')) {
  $('btn-launch-settings').onclick = () => {
    launchEl.hidden = true
    sfx.init()
    sfx.uiClick(true)
    openHangar('settings')
  }
}
document.querySelectorAll('#launch-diffs [data-diff]').forEach(btn => {
  btn.onclick = () => {
    sfx.init(); sfx.uiClick(true)
    state.difficulty = btn.dataset.diff
    saveProgress(state)
    applyProgress()
    refreshLaunchOverlay()
  }
})

// Commercial Gamepad Driver, Tactical Pause Menu, Hit-Marker, Kill-Feed, Active Reload & Flight Drill
const gamepad = createGamepadDriver()
let padState = null
let paused = false
let hangarYaw = 0.68, hangarDrag = false, hangarLastX = 0
let titleOrbitT = 0
const hitMark = { t: 0, kind: 'hit' }
const damageArcs = []
const killFeed = []
let activeReloadFail = false
let overchargedMag = false

function pushKillFeed(text, col = '#ffcf33') {
  killFeed.unshift({ text, col, ttl: 5.2 })
  if (killFeed.length > 4) killFeed.length = 4
}

let coachSuppressed = false
const tutMoveKeys = new Set()
const TUT_STEPS = [
  { id: 'move', label: '推进与升降', key: 'WASD / 空格', keys: ['W', 'A', 'S', 'D'], title: '用 WASD 飞行，空格上升', hint: '鼠标控制视角，C 下降。飞一小段就行', radio: '苍穹号：「先让机体动起来。WASD 推进，空格拉升，鼠标转向。」', done: false },
  { id: 'fire', label: '开火', key: '左键', keys: ['鼠标左键'], title: '按住鼠标左键开火', hint: '第一次点击会接管视角；对准前方靶机或敌机', radio: '苍穹号：「武器保险已解除。对着目标扣下扳机。」', done: false },
  { id: 'boost', label: '加速飞行', key: 'Shift', keys: ['Shift'], title: '按住 Shift 加速', hint: '加速消耗能量，松开后会自动恢复', radio: '苍穹号：「推进器全开！Shift 可以冲刺，能量见底前松手。」', done: false },
  { id: 'blade', label: '切换光刃并挥砍', key: '2 + 左键', keys: ['2', '左键'], title: '按 2 切换光刃，再按左键挥砍', hint: '光刃适合近身，按 1 换回枪械', radio: '苍穹号：「近距离用光刃。按 2 切换，贴近目标再挥砍。」', done: false },
  { id: 'missile', label: '锁定目标，松开发射', key: '长按 E', keys: ['长按 E'], title: '长按 E 锁定，松开发射导弹', hint: '准星扫过的敌人都会被标记，最多可多目标齐射', radio: '苍穹号：「导弹可以多重锁定。长按 E 标记，松手齐射。」', done: false },
  { id: 'dodge', label: '闪避或终结敌人', key: 'Q / F', keys: ['Q'], title: '按 Q 闪避，或在近处按 F 终结', hint: '闪避瞬间不会受伤；终结残血敌人可回复耐久', radio: '苍穹号：「被锁定时用 Q 翻滚。敌人残血时按 F 直接终结。」', done: false },
  { id: 'orbital', label: '呼叫母舰炮击', key: 'X', keys: ['X'], title: '按 X 呼叫苍穹号炮击', hint: '大范围清场，有冷却时间', radio: '苍穹号：「需要火力支援就按 X，我会从轨道开炮。」', done: false },
]
let coachStep = null, coachFlashT = null
function updateCoach(show) {
  const el = $('coach'); if (!el) return
  const cur = TUT_STEPS.find(s => !s.done)
  if (!show || !cur) { el.classList.remove('show'); coachStep = null; return }
  if (coachStep !== cur.id) {
    coachStep = cur.id
    $('coach-keys').innerHTML = cur.keys.map(k => `<kbd>${k}</kbd>`).join('')
    $('coach-t').textContent = cur.title
    $('coach-s').textContent = cur.hint
    el.classList.remove('ok')
    if (cur.radio && cur.id !== 'move') sayRadio(cur.radio, null, 5.5)
  }
  el.classList.add('show')
}
function refreshTutorialUI() {
  const card = $('tut-card'), list = $('tut-list'), prog = $('tut-prog'), goalEl = $('tut-goal')
  if (!card || !list) return
  const show = !activeTrial && !state.tutorialDone && state.totalKills < 15 && launchEl.hidden && !hangar.isOpen() && !paused && !photoMode && !victoryOpen
  card.hidden = !show
  updateCoach(show && !coachSuppressed)
  if (!show) return
  const doneCnt = TUT_STEPS.filter(s => s.done).length
  if (prog) prog.textContent = `${doneCnt}/${TUT_STEPS.length}`
  if (goalEl) {
    const ch = getCurrentChapter(state)
    const nextRelay = relays.find(r => r.id === ch.relay && !r.cleared)
    const dStr = nextRelay ? `（约 ${Math.round(nextRelay.o.position.distanceTo(pos))}m）` : ''
    goalEl.innerHTML = nextRelay
      ? `当前目标：飞向${ch.zh}中继塔${dStr}<small>按 [Tab] 扫描标亮目标 · 按 [G] 可随时进三章北岸剧情</small>`
      : `当前目标：${ch.id <= CHAPTERS.length ? ch.code + ' · ' + ch.zh : '自由探索与剧情挑战'}<small>按 [G] 打开机库强化机甲，或进入「剧情副本」</small>`
  }
  const firstUndone = TUT_STEPS.findIndex(s => !s.done)
  list.innerHTML = TUT_STEPS.map((s, idx) => `<div class="tut-row ${s.done ? 'done' : idx === firstUndone ? 'next' : ''}"><span>${s.done ? '✓' : idx === firstUndone ? '▶' : '▸'} ${s.label}</span><span style="color:#ffbb59">[${s.key}]</span></div>`).join('')
}
function skipTutorial() {
  if (state.tutorialDone) return
  state.tutorialDone = true; saveProgress(state)
  for (const s of TUT_STEPS) s.done = true
  toast('已跳过教程，随时可在机库查看操作说明', 2.4)
  refreshTutorialUI()
}
function markTutorial(id) {
  if (state.tutorialDone) return
  const step = TUT_STEPS.find(s => s.id === id)
  if (!step || step.done) return
  step.done = true
  const ce = $('coach'); if (ce && coachStep === id) { ce.classList.add('ok'); clearTimeout(coachFlashT); coachFlashT = setTimeout(() => refreshTutorialUI(), 650) }
  sfx.uiClick(true)
  if (TUT_STEPS.every(s => s.done)) {
    state.tutorialDone = true
    state.alloy += 300; state.cores += 2; addXP(180); saveProgress(state)
    sfx.fanfare()
    showBanner('训练完成', '你已掌握基本操作', '获得 300 合金和 2 晶核。按 [G] 打开机库升级机甲', 3.8)
  }
  refreshTutorialUI()
}

function setPaused(on) {
  if (on && (!launchEl.hidden || victoryOpen || hangar.isOpen() || photoMode)) return
  paused = !!on
  const pm = $('pause-menu')
  if (pm) pm.hidden = !paused
  if (paused) {
    active = false; boost = false; eHold = false; paintedTargets = []; tapped.clear(); for (const k in keys) keys[k] = false
    if (document.pointerLockElement) document.exitPointerLock()
    $('help').hidden = true
    const padInfo = $('pm-pad-info')
    if (padInfo && gamepad.isConnected()) padInfo.textContent = `已连接手柄 ${gamepad.getName()}（LT 瞄准 · RT 射击 · RB 加速 · LB 导弹 · X 终结或换弹 · Y 切换武器 · 十字键使用技能）`
    sfx.uiClick(false)
  } else {
    sfx.uiClick(true)
    start()
  }
  refreshTutorialUI()
}
if ($('pm-resume')) $('pm-resume').onclick = () => { setPaused(false); fx.requestPointerLock()?.catch(() => {}) }
if ($('pm-hangar')) $('pm-hangar').onclick = () => { setPaused(false); openHangar('upgrades') }
if ($('pm-settings')) $('pm-settings').onclick = () => { setPaused(false); openHangar('settings') }
if ($('pm-photo')) $('pm-photo').onclick = () => { setPaused(false); togglePhotoMode() }
if ($('pm-title')) $('pm-title').onclick = () => {
  paused = false; if ($('pause-menu')) $('pause-menu').hidden = true
  active = false; stopTrial(); refreshLaunchOverlay(); launchEl.hidden = false; refreshTutorialUI()
}
$('btn-freeroam').onclick = () => {
  victoryEl.hidden = true; victoryOpen = false; missionPhase = 3
  start(); fx.requestPointerLock()?.catch(() => {})
  const next = getCurrentChapter(state)
  if (next.id <= CHAPTERS.length) showBanner(next.code, next.zh, '下一站已标在罗盘上，按 G 查看战役详情', 3.4)
  else showBanner('自由探索', '封锁已解除', '按 [G] 打开机库，参加无尽守卫战、接悬赏或挑战竞速', 3.4)
}
$('btn-next-threat').onclick = () => {
  storyCommQueue.length = 0
  state.threatLevel++; state.campaignDamCleared = false; state.relaysCleared = []; state.subBossesCleared = []; saveProgress(state)
  stopArena()
  removeEncounterFoes(f => f.subBossId)
  resetRelays()
  applyProgress()
  respawnFoe(boss)
  snapToSpawn(0, 49.0, 206, 0, -0.08)
  hp = stats.maxHp; shield = stats.maxShield; shieldWasZero = false; en = stats.maxEn; mag = stats.magSize; reserve = stats.reserveMax
  runTime = 0; runKills = 0; victoryOpen = false; victoryEl.hidden = true; openingSent = false
  start(); fx.requestPointerLock()?.catch(() => {})
  showBanner(`威胁 ${state.threatLevel} 级`, '新一轮开始了', '中继塔和首领已重置。敌人更强，奖励也更多', 3.6)
}

const sfx = createAudio()
if (state.settings) sfx.setVolumes({ master: state.settings.volMaster, sfx: state.settings.volSfx, bgm: state.settings.volBgm, radio: state.settings.volRadio })
function sayRadio(text, clipId = null, dur = 7.5) {
  radioOverride = text
  let vDur = 0
  if (typeof clipId === 'string') vDur = sfx.playVoice(clipId)
  else if (clipId !== false) sfx.squelch(true)
  radioTimer = max(dur, vDur)
}
function dispatchOnce(key, text, clipId = null, dur = 8.5) {
  if (firedComms.has(key)) return
  firedComms.add(key)
  sayRadio(text, clipId, dur)
}
function toast(text, dur = 2.4) {
  if (bannerEl?.classList.contains('show')) return
  $('msg').textContent = text; clearTimeout(toast.t); toast.t = setTimeout(() => { $('msg').textContent = '' }, dur * 1000)
}

function addXP(amount) {
  const prevRank = getPilotRank(state.xp || 0).rank
  state.xp = (state.xp || 0) + amount
  const newRank = getPilotRank(state.xp)
  if (newRank.rank > prevRank) {
    stats = getStats(state, getActiveGunId())
    sfx.fanfare()
    showBanner(`升至 ${newRank.rank} 级`, `新军衔 · ${newRank.zh}`, `所有武器伤害 +${Math.round(newRank.bonus * 100)}%`, 3.6)
  }
}

function getActiveGunId() {
  if (activeSlot === 2 && state.secondary && state.secondary !== 'blade' && WEAPONS[state.secondary]) return state.secondary
  return state.primary || 'pulse'
}

function applyProgress() {
  const prevMaxHp = stats.maxHp
  const prevMaxSh = stats.maxShield
  const curGun = getActiveGunId()
  stats = getStats(state, curGun)
  heroMat.uniforms.livery.value = state.livery
  joints.setChassis(state.chassis)
  if (activeSlot === 2 && (!state.secondary || state.secondary === 'blade')) {
    combatMode = 'blade'; arsenal.setMode('blade')
  } else {
    combatMode = 'gun'; arsenal.setMode('gun'); arsenal.setWeapon(curGun)
  }
  wingman.visible = state.wingmanEnabled !== false
  hp = min(stats.maxHp, hp + max(0, stats.maxHp - prevMaxHp))
  shield = min(stats.maxShield, shield + max(0, stats.maxShield - prevMaxSh))
  en = min(stats.maxEn, en)
  mag = min(stats.magSize, max(mag, 0))
  reserve = min(stats.reserveMax, max(reserve, 0))
  if (mag === 0 && reserve === 0) { mag = stats.magSize; reserve = stats.reserveMax }
  slotAmmo[1] = null; slotAmmo[2] = null
  for (const f of foes) syncFoeLimits(f, state.threatLevel, stats.enemyHpMul)
  if (hangar?.isOpen()) vfx.spawnImpactFlare(pos.clone().add(V(0, 1.1, 0)), 0x42f4ff, 1.45)
  checkAchievements()
}

function startApexRaid() {
  stopArena()
  stopTrial()
  // Clean up any existing Apex raid foes
  for (let i = foes.length - 1; i >= 0; i--) {
    if (foes[i].isApex) { if (foes[i].beam) foes[i].beam.dispose(); scene.remove(foes[i].o); foes.splice(i, 1) }
  }
  snapToSpawn(0, 82, -608, 0, -0.06)
  hp = stats.maxHp; shield = stats.maxShield; shieldWasZero = false; en = stats.maxEn; mag = stats.magSize; reserve = stats.reserveMax
  spawnFoe({
    kind: 'boss', region: 'citadel', home: V(APEX_RAID_DEF.x, APEX_RAID_DEF.y, APEX_RAID_DEF.z),
    hpBase: 480, scale: 4.80, orbitR: 34, bob: 8, eventTag: true, isApex: true,
    subBossName: APEX_RAID_DEF.name,
  })
  spawnFoe({
    kind: 'carrier', region: 'citadel', home: V(48, 86, -716),
    hpBase: 215, scale: 3.30, orbitR: 28, bob: 5, eventTag: true, isApex: true,
    subBossName: '护航母舰',
  })
  state.waypoint = { id: 'apex_raid', name: APEX_RAID_DEF.name, x: APEX_RAID_DEF.x, y: APEX_RAID_DEF.y, z: APEX_RAID_DEF.z }
  sfx.subBossAlert()
  vfx.triggerLight(V(APEX_RAID_DEF.x, APEX_RAID_DEF.y, APEX_RAID_DEF.z), 0xffcf33, 3.2)
  showBanner('首领挑战', APEX_RAID_DEF.name, '前往北部大坝的水库，击败指挥舰可获得 8 晶核', 4.2)
  sayRadio('苍穹号：「重型指挥舰到了北边的水库。小心敌舰放出的无人机！」', 'vo_event_start', 10)
  start()
}

// ============================================================================
// REGIONAL TITAN SUB-BOSSES, BOUNTY CONTRACTS, ENDLESS ARENA & SPEED TRIALS
// ============================================================================
function showBossIntro(tag, title, sub, dur = 2.4) {
  if (!bossIntroEl) return
  bossIntroEl.querySelector('span').textContent = tag
  bossIntroEl.querySelector('b').textContent = title
  bossIntroEl.querySelector('small').textContent = sub
  bossIntroEl.classList.add('show')
  clearTimeout(bossIntroTimer)
  bossIntroTimer = setTimeout(() => bossIntroEl.classList.remove('show'), dur * 1000)
}

function triggerCineFocus(targetPos, dur = 3.2, caption = '') {
  cineFocusPos.copy(targetPos)
  cineFocusDur = dur
  cineFocusT = dur
  setCineBars(true, caption)
}

function showTacticalChoice(cfg) {
  if (!tacticalEl || activeChoice || choiceFired.has(cfg.id)) return
  choiceFired.add(cfg.id)
  activeChoice = cfg
  $('tc-title').textContent = cfg.title
  $('tc-desc').textContent = cfg.desc
  $('tc-a-txt').textContent = cfg.a.label
  $('tc-b-txt').textContent = cfg.b.label
  tacticalEl.hidden = false
  sfx.uiClick(true)
}

function resolveTacticalChoice(which) {
  if (!activeChoice) return
  const pick = which === 0 ? activeChoice.a : activeChoice.b
  activeChoice = null
  if (tacticalEl) tacticalEl.hidden = true
  sfx.fanfare()
  pick.run()
}
if ($('tc-opt-a')) $('tc-opt-a').onclick = () => resolveTacticalChoice(0)
if ($('tc-opt-b')) $('tc-opt-b').onclick = () => resolveTacticalChoice(1)

function triggerOrbitalStrike(freeTarget = null) {
  if (!freeTarget && orbitalCool > 0) return
  const fwd = forward()
  let strikePos = freeTarget ? freeTarget.clone() : null
  if (!strikePos) {
    // Prefer closest hostile near reticle within 260m
    let bestF = null, bestSc = -Infinity
    for (const f of foes) {
      if (!f.o.visible || f.dying > 0) continue
      const dv = f.o.position.clone().sub(pos), d = dv.length()
      if (d > 280) continue
      const dot = dv.normalize().dot(fwd)
      if (dot > 0.72 && dot - d * 0.001 > bestSc) { bestSc = dot - d * 0.001; bestF = f }
    }
    strikePos = bestF ? bestF.o.position.clone() : pos.clone().addScaledVector(fwd, 95)
    strikePos.y = max(2, sampleFloor(strikePos.x, strikePos.z))
  }
  if (!freeTarget) orbitalCool = 65.0
  sfx.orbitalLock()
  sayRadio('炮手：「已瞄准。三、二、一，开火！」', false, 5.5)
  callout(strikePos.clone().add(V(0, 8, 0)), '母舰主炮已锁定目标', '#52ffff', 22)
  vfx.spawnOrbitalStrike(strikePos, p => {
    sfx.orbitalImpact()
    shake = max(shake, 1.1)
    chroma.value = max(chroma.value, 0.85)
    shockwave(p, '#52ffff', 165, 0.52)
    shockwave(p, '#ffcf33', 115, 0.40)
    const blastR = 19
    const blastDmg = stats.weaponDmg * 4.2
    for (const f of foes) {
      if (!f.o.visible || f.dying > 0) continue
      const d = f.o.position.distanceTo(p)
      if (d < blastR) {
        wound(f, blastDmg * (1 - d / (blastR * 1.4)), 'missile')
      }
    }
    for (const r of relays) if (!r.cleared && r.o.position.distanceTo(p) < blastR) hitRelay(r, blastDmg)
    for (const fc of fuelCores) if (fc.alive && fc.o.position.distanceTo(p) < blastR) detonateFuelCore(fc)
  })
}

function predictAim(origin, projSpeed, lead = 0.60) {
  const dist = origin.distanceTo(pos)
  const flight = min(1.35, dist / max(10, projSpeed))
  const pred = pos.clone().addScaledVector(vel, flight * lead)
  return pred.sub(origin).normalize()
}

function spawnSubBoss(sbDef) {
  if (!sbDef || (state.subBossesCleared || []).includes(sbDef.id)) return
  if (foes.some(f => f.subBossId === sbDef.id && f.o.visible)) return
  spawnFoe({
    kind: sbDef.kind, region: sbDef.region,
    home: V(sbDef.x, sbDef.y, sbDef.z),
    hpBase: sbDef.hpBase, scale: sbDef.scale, orbitR: 26, bob: 5,
    eventTag: true, subBossId: sbDef.id, subBossName: sbDef.name, subBossDef: sbDef,
  })
  state.waypoint = { id: sbDef.id, name: sbDef.name, x: sbDef.x, y: sbDef.y, z: sbDef.z }
  sfx.subBossAlert()
  vfx.triggerLight(V(sbDef.x, sbDef.y, sbDef.z), 0xff2850, 2.8)
  showBossIntro(`第 ${sbDef.chapter} 章 · 区域首领`, sbDef.name, '先打破护盾，再集中火力攻击', 2.5)
  triggerCineFocus(V(sbDef.x, sbDef.y, sbDef.z), 2.1, `发现${sbDef.name}`)
  sayRadio(`影隼：「${sbDef.name}来了！我引开火力，你打掉它的护盾。」`, 'vo_event_start', 9.5)
}

function removeEncounterFoes(matches) {
  for (let i = foes.length - 1; i >= 0; i--) {
    const f = foes[i]
    if (!matches(f)) continue
    f.o.visible = false
    clearOwnerOrbs(f)
    f.beam?.dispose()
    // Only the reactor meshes are allocated per ship. Hull and thrusters are shared.
    if (f.weakpoint) {
      for (const mesh of f.weakpoint.children) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    }
    scene.remove(f.o)
    foes.splice(i, 1)
  }
  for (const hazards of [shots, enemyMissiles, plasmaMines]) {
    for (let i = hazards.length - 1; i >= 0; i--) {
      if (!hazards[i].shooter || !matches(hazards[i].shooter)) continue
      scene.remove(hazards[i].o)
      hazards.splice(i, 1)
    }
  }
}

function clearArenaWave() {
  // Carrier drones belong to the wave but are not mandatory kills in its squad.
  removeEncounterFoes(f => f.arenaTag)
  activeArena.squad.length = 0
}

function stopArena() {
  if (!activeArena) return
  clearArenaWave()
  activeArena = null
}

function spawnArenaWave(waveNum) {
  const count = 3 + min(9, waveNum)
  const scaleHp = 1 + (waveNum - 1) * 0.14
  const squad = []
  const cx = 0, cy = 56, cz = 34
  for (let i = 0; i < count; i++) {
    const a = (i / count) * pi * 2 + waveNum * 0.4
    const rad = 46 + (i % 3) * 14
    let kind = 'hunter', hpBase = 5, scale = 1.08
    if (i === 0 && waveNum % 5 === 0) { kind = 'titan'; hpBase = 26; scale = 1.85 }
    else if (i === 0 && waveNum >= 4 && waveNum % 4 === 0) { kind = 'carrier'; hpBase = 24; scale = 1.78 }
    else if (i % 5 === 1 && waveNum >= 2) { kind = 'interceptor'; hpBase = 7; scale = 1.18 }
    else if (i % 5 === 2 && waveNum >= 3) { kind = 'berserker'; hpBase = 11; scale = 1.28 }
    else if (i % 5 === 3 && waveNum >= 4) { kind = 'bomber'; hpBase = 15; scale = 1.35 }
    else if (i % 4 === 1 && waveNum >= 2) { kind = 'heavy'; hpBase = 11; scale = 1.38 }
    else if (i % 4 === 2 && waveNum >= 3) { kind = 'sniper'; hpBase = 7.5; scale = 1.25 }
    squad.push(spawnFoe({
      kind, region: 'hub',
      home: V(cx + cos(a) * rad, cy + (i % 3 - 1) * 7, cz + sin(a) * rad),
      hpBase: Math.round(hpBase * scaleHp), scale, orbitR: 20, bob: 5, arenaTag: true,
    }))
  }
  activeArena.squad = squad
  activeArena.intermission = 0
  if (waveNum % 5 === 0) {
    sfx.subBossAlert()
    showBanner('无尽守卫战', `第 ${waveNum} 波 · 首领来了`, `消灭全部 ${squad.length} 个目标，获得 3 晶核和合金`, 3.6)
  } else {
    sfx.fanfare()
    showBanner('无尽守卫战', `第 ${waveNum} 波`, `消灭 ${squad.length} 个目标。按 [Z] 呼叫僚机，[V] 开启超载`, 3.0)
  }
}

function startArena() {
  stopArena()
  stopTrial()
  snapToSpawn(0, 62, 114, 0, -0.08)
  hp = stats.maxHp; shield = stats.maxShield; shieldWasZero = false; en = stats.maxEn; mag = stats.magSize; reserve = stats.reserveMax
  activeArena = { wave: 1, squad: [], intermission: 0, isGauntlet: false }
  sfx.fastTravel()
  burst(pos, '#42f4ff', 28); shockwave(pos, '#ff4688', 130, 0.45)
  spawnArenaWave(1)
  start()
}

function spawnGauntletRound(round) {
  const cx = 0, cy = 58, cz = 32
  const defs = round === 1
    ? [
      { kind: 'titan', hpBase: 26, scale: 1.75, off: [0, 8, -20], name: '先锋舰' },
      { kind: 'berserker', hpBase: 12, scale: 1.3, off: [-26, 4, 8] },
      { kind: 'berserker', hpBase: 12, scale: 1.3, off: [26, 4, 8] },
      { kind: 'interceptor', hpBase: 7, scale: 1.18, off: [0, 16, 16] },
    ]
    : round === 2
      ? [
        { kind: 'titan', hpBase: 34, scale: 1.92, off: [0, 10, -24], name: '重型炮舰' },
        { kind: 'bomber', hpBase: 17, scale: 1.38, off: [-34, 16, 4] },
        { kind: 'bomber', hpBase: 17, scale: 1.38, off: [34, 16, 4] },
        { kind: 'interceptor', hpBase: 8, scale: 1.2, off: [0, 2, 20] },
      ]
      : [
        { kind: 'boss', hpBase: 64, scale: 2.15, off: [0, 12, -32], name: '守卫舰' },
        { kind: 'carrier', hpBase: 28, scale: 1.78, off: [44, 14, -10], name: '护航母舰' },
        { kind: 'berserker', hpBase: 14, scale: 1.35, off: [-32, 6, 10] },
      ]
  const squad = defs.map(d => spawnFoe({
    kind: d.kind, region: 'hub', home: V(cx + d.off[0], cy + d.off[1], cz + d.off[2]),
    hpBase: d.hpBase, scale: d.scale, orbitR: 24, bob: 5, arenaTag: true, subBossName: d.name || '',
  }))
  activeArena.squad = squad
  activeArena.intermission = 0
  sfx.subBossAlert()
  showBossIntro(`首领连战 · 第 ${round}/3 轮`, round === 1 ? '先锋舰' : round === 2 ? '重型炮舰' : '守卫舰和护航母舰', '击落全部敌机。每轮结束后自动修复机甲', 2.4)
}

function startGauntlet() {
  stopArena()
  stopTrial()
  snapToSpawn(0, 62, 114, 0, -0.08)
  hp = stats.maxHp; shield = stats.maxShield; shieldWasZero = false; en = stats.maxEn; mag = stats.magSize; reserve = stats.reserveMax
  activeArena = { wave: 1, squad: [], intermission: 0, isGauntlet: true }
  sfx.fastTravel()
  burst(pos, '#b85cff', 30); shockwave(pos, '#b85cff', 145, 0.48)
  spawnGauntletRound(1)
  start()
}

function startBounty(def) {
  stopArena(); stopTrial()
  // Clean up any previous bounty squad
  if (activeBounty) {
    for (const f of activeBounty.squad) {
      if (f.beam) f.beam.dispose()
      scene.remove(f.o)
      const idx = foes.indexOf(f)
      if (idx >= 0) foes.splice(idx, 1)
    }
  }
  const squad = def.squad.map(s => spawnFoe({
    kind: s.kind, region: def.region,
    home: V(def.x + s.off[0], def.y + s.off[1], def.z + s.off[2]),
    hpBase: s.hpBase, scale: s.scale, orbitR: 20, bob: 5, bountyTag: true,
  }))
  activeBounty = { def, squad }
  state.waypoint = { id: def.id, name: def.name, x: def.x, y: def.y, z: def.z }
  showBanner('已接下悬赏', def.name, `跟着罗盘找目标。奖励 ${def.rewardAlloy} 合金和 ${def.rewardCores} 晶核`, 3.4)
  sayRadio(`苍穹号：「悬赏目标在${REGIONS.find(r => r.id === def.region)?.zh || '标记处'}。把它们全部击落。」`, 'vo_event_start', 8)
}

function stopTrial() {
  if (!activeTrial) return
  trialGates.clear()
  activeTrial = null
  refreshTutorialUI()
}

function startTrial(course) {
  stopArena()
  const rings = trialGates.build(course)
  const first = rings[0]
  const spawn = first.pos.clone().addScaledVector(first.normal, 28)
  spawn.y = max(8, spawn.y)
  const heading = first.pos.clone().sub(spawn).normalize()
  bannerEl.classList.remove('show')
  $('msg').textContent = ''
  snapToSpawn(spawn.x, spawn.y, spawn.z, Math.atan2(-heading.x, -heading.z), Math.asin(heading.y))
  hp = stats.maxHp; shield = stats.maxShield; shieldWasZero = false; en = stats.maxEn
  activeTrial = { course, rings, nextIdx: 0, elapsed: 0, precise: 0, goal: precisionGoal(course) }
  sfx.fastTravel()
  start()
}

function updateTrial(from, dir) {
  const trial = activeTrial
  const { course, rings, nextIdx } = trial
  const gate = rings[nextIdx]
  gate.mesh.rotateZ(dt * 0.45)
  const crossing = advanceTrial(trial, from, pos, dt)
  if (!crossing) return
  trialGates.pass(rings, nextIdx)
  en = stats.maxEn
  exhausted = false
  if (overdriveTime <= 0) overdriveCharge = min(100, overdriveCharge + (crossing.precise ? 18 : 10))
  const color = crossing.precise ? 0xffcc48 : 0x52ffff
  sfx.trialRing(nextIdx, crossing.precise)
  vfx.triggerLight(gate.pos, color, 1.3)
  shockwave(gate.pos, crossing.precise ? '#ffcc48' : '#52ffff', 85, 0.3)
  if (trial.nextIdx < rings.length) return
  const result = recordTrial(state, trial)
  stopTrial()
  sfx.fanfare()
  const title = result.gold ? '获得金牌 ★' : '完成竞速'
  const timeText = result.time.toFixed(2) + ' 秒'
  const precision = `穿过环心 ${trial.precise}/${rings.length}${result.precisionAward ? ' · 首次达标 +1 晶核' : ''}`
  awardLoot(pos.clone().addScaledVector(dir, 12), result.alloy, result.cores, result.gold ? '金牌' : '完赛', result.xp, course.region)
  showBanner(title, `${course.name} · ${timeText}`, `${result.newBest ? '刷新纪录' : '最佳 ' + state.trialBests[course.id].toFixed(2) + ' 秒'} · ${precision} · 金牌 ≤ ${course.parTime} 秒`, 3.6)
  checkAchievements()
}

let operation = null
let curtainT = null
function sceneCurtain(tag, title, sub = '', color = '#68eeff', hold = 1500) {
  const c = $('curtain'); if (!c) return
  c.style.setProperty('--cv', color)
  $('cv-tag').textContent = tag; $('cv-title').textContent = title; $('cv-sub').textContent = sub
  clearTimeout(curtainT)
  c.classList.remove('card'); c.classList.add('on')
  void c.offsetWidth
  requestAnimationFrame(() => c.classList.add('card'))
  curtainT = setTimeout(() => { c.classList.remove('on'); curtainT = setTimeout(() => c.classList.remove('card'), 800) }, hold)
}
function launchOperation(def,checkpoint) {
  sceneCurtain(`北岸来信 · 第 ${def.number} 章`, def.title, def.area || def.subtitle || '', def.color || '#68eeff', 1500)
  stopArena()
  stopTrial()
  active = false
  launchCineT = execAnimT = cineFocusT = killSlowT = dodgeSlowT = hitstop = 0
  setCineBars(false)
  sfx.init()
  sfx.setTimeWarp(0)
  const rules = checkpoint ? { ...state, difficulty:checkpoint.difficulty, threatLevel:checkpoint.threatLevel } : state
  operation = enterOperation(def, {
    rig, motion, arsenal, body, props, pipeline, fx, ctx, state:rules, sfx, gamepad,
    checkpoint,
    onCheckpoint(step, time, outcome) {
      if (recordCheckpoint(state, def.id, step, time, outcome, rules)) saveProgress(state)
    },
    onWin: (seconds, result) => {
      const payout = settleOperation(state, def, seconds, result, rules.difficulty)
      addXP(payout.xp)
      saveProgress(state)
      return payout
    },
    onNext: nextDef => {
      operation = null
      arsenal.setMode(combatMode)
      if (combatMode === 'gun') arsenal.setWeapon(getActiveGunId())
      launchOperation(nextDef, operationCheckpoint(state, nextDef.id))
    },
    onLeave: () => {
      operation = null
      arsenal.setMode(combatMode)
      if (combatMode === 'gun') arsenal.setWeapon(getActiveGunId())
      refreshLaunchOverlay()
      sceneCurtain('任务结束', '返回苍穹号机库', '', '#ffbb59', 700)
      openHangar('operations')
    },
  })
}

const hangar = createHangar({
  onStartOperation: launchOperation,
  onOpenDossier: openStoryDossier,
  state,
  pipeline,
  sfx,
  onApply: () => { applyProgress(); sfx.upgrade() },
  onFastTravel: r => {
    stopArena(); stopTrial()
    const yawMap = { hub: 0, canyon: 0, shipyard: -pi * 0.42, quarry: pi * 0.42, skyline: pi * 0.48, reef: -pi * 0.35, highland: pi * 0.35, citadel: 0 }
    snapToSpawn(r.fastTravel[0], r.fastTravel[1], r.fastTravel[2], yawMap[r.id] || 0, -0.10)
    hp = stats.maxHp; shield = stats.maxShield; shieldWasZero = false; en = stats.maxEn; mag = stats.magSize; reserve = stats.reserveMax
    burst(pos, '#42f4ff', 30); shockwave(pos, '#42f4ff', 120, 0.45); sfx.fastTravel()
    vfx.triggerLight(pos, 0x42f4ff, 2.0)
    toast('已到达' + r.zh, 2.2)
    start()
  },
  onSetWaypoint: wp => { if (wp) sayRadio(`苍穹号：「已在罗盘上标出${wp.name}，跟着标记飞就行。」`, null, 5) },
  onStartBounty: b => startBounty(b),
  onStartTrial: startTrial,
  onStopTrial: () => { stopTrial(); start(); toast('已退出竞速', 1.6) },
  onStartArena: () => startArena(),
  onStopArena: () => { stopArena(); toast('已退出无尽守卫战', 2.0) },
  onStartApexRaid: () => startApexRaid(),
  onStartGauntlet: () => startGauntlet(),
  onSetQuality: id => {
    pipeline.setPreset(id)
    resize()
    toast(`画质已切换为${pipeline.getPresetDef().zh}`, 2.2)
  },
  onSetWeather: mode => {
    activeMoodId = getActiveMoodId()
    const label = mode === 'auto' ? '自动变化' : (WEATHER_MOODS[mode]?.zh || mode)
    toast(`天气已设为${label}`, 2.2)
  },
  onSettingsChange: st => {
    sfx.setVolumes({ master: st.volMaster, sfx: st.volSfx, bgm: st.volBgm, radio: st.volRadio })
  },
  onImportSave: parsed => {
    const pilot = readProgress(parsed)
    Object.assign(state, pilot)
    restoreWorldProgress()
    saveProgress(state)
    toast('已导入存档，游戏进度已恢复', 2.6)
  },
  onReset: () => {
    restoreWorldProgress()
    toast('存档已重置', 2)
  },
  onClose: () => { if (activeTrial) start(); else refreshTutorialUI() },
})

// Loading a different pilot in the hangar must update the live world as well
// as the checklist. Otherwise already-opened caches pay out a second time.
function restoreWorldProgress() {
  storyCommQueue.length = 0
  radioTimer = 0
  firedComms.clear()
  lastRegionId = ''
  openingSent = false
  stopArena()
  stopTrial()
  removeEncounterFoes(f => f.subBossId || f.bountyTag || f.isApex || f.eventTag)
  activeBounty = null
  activeEvent?.beacon?.dispose()
  activeEvent = null
  nextEventTimer = 55
  for (const d of lootDrops) scene.remove(d.o)
  lootDrops.length = 0
  activeSlot = 1
  loading = 0
  activeReloadFail = overchargedMag = false
  applyProgress()
  resetRelays()
  for (const c of crystals) {
    c.mined = state.crystalsMined.includes(c.id)
    c.hp = 3
    c.o.visible = !c.mined
  }
  for (const p of pickups) p.visible = !state.cachesOpened.includes(p.userData.id)
  for (const r of relicVaults) {
    r.found = state.relicsFound.includes(r.id)
    r.o.visible = !r.found
  }
  crossed.clear()
  for (const index of state.ringsCleared) crossed.add(index)
  pods = state.cachesOpened.length
  hp = stats.maxHp; shield = stats.maxShield; shieldWasZero = false; en = stats.maxEn
  mag = stats.magSize; reserve = stats.reserveMax
  const v = state.settings
  sfx.setVolumes({ master: v.volMaster, sfx: v.volSfx, bgm: v.volBgm, radio: v.volRadio })
  refreshLaunchOverlay()
}

function selectSlot(slot) {
  const secId = state.secondary || 'blade'
  const wantBlade = slot === 2 && secId === 'blade'
  if (slot === activeSlot) {
    if (!wantBlade) cycleGun()
    return
  }
  // Save current gun slot ammo before switching
  if (combatMode === 'gun') slotAmmo[activeSlot] = { id: getActiveGunId(), mag, reserve }
  activeSlot = slot
  styleScore = min(260, styleScore + 6)
  if (wantBlade) {
    combatMode = 'blade'; arsenal.setMode('blade'); loading = 0
    sfx.bladeDraw()
    callout(pos.clone().addScaledVector(forward(), 7), '[2] 已切换到光刃', '#52ffff')
  } else {
    const gunId = slot === 2 ? secId : (state.primary || 'pulse')
    combatMode = 'gun'; arsenal.setMode('gun'); arsenal.setWeapon(gunId)
    stats = getStats(state, gunId)
    const saved = slotAmmo[slot]
    if (saved && saved.id === gunId) { mag = min(stats.magSize, saved.mag); reserve = min(stats.reserveMax, saved.reserve) }
    else { mag = stats.magSize; reserve = stats.reserveMax }
    loading = 0; overchargedMag = false; activeReloadFail = false
    sfx.gunDraw()
    callout(pos.clone().addScaledVector(forward(), 7), `[${slot}] ${stats.weapon.zh}`, slot === 2 ? '#52f4ff' : '#ffb830')
  }
}

function switchWeapon(id) {
  if (!state.unlockedWeapons.includes(id)) return
  if (combatMode !== 'gun') { activeSlot = 1; combatMode = 'gun'; arsenal.setMode('gun') }
  const curId = getActiveGunId()
  if (curId === id) return
  if (activeSlot === 2 && state.secondary !== 'blade') state.secondary = id
  else state.primary = id
  saveProgress(state); stats = getStats(state, id)
  arsenal.setWeapon(id)
  mag = stats.magSize; reserve = stats.reserveMax; loading = 0; overchargedMag = false; activeReloadFail = false
  slotAmmo[activeSlot] = { id, mag, reserve }
  sfx.weaponSwitch()
  styleScore = min(260, styleScore + 8)
  callout(pos.clone().addScaledVector(forward(), 8), `[${activeSlot}] ${stats.weapon.zh}`, '#42f4ff')
}

function cycleGun() {
  const list = state.unlockedWeapons
  if (list.length < 2) return
  const cur = getActiveGunId()
  switchWeapon(list[(list.indexOf(cur) + 1) % list.length])
}

function setCombatMode(m) {
  selectSlot(m === 'blade' ? 2 : 1)
}

function triggerScan() {
  if (scanCool > 0) return
  scanCool = 5.5; scanMarkTime = stats.scanDuration; scanAnim = 1.4
  scan.origin.value.copy(pos); scan.radius.value = 0; scan.alpha.value = 1
  sfx.scan()
  vfx.triggerLight(pos, 0x42f4ff, 1.5)
  sayRadio(`苍穹号：「已标出周围 ${stats.scanRadius} 米内的敌人和矿石。」`, false, 4.5)
}

function triggerOverdrive() {
  if (overdriveTime > 0 || overdriveCharge < 100) return
  overdriveCharge = 0
  overdriveTime = stats.overdriveDur
  en = stats.maxEn
  mag = stats.magSize
  loading = 0
  missileCool = 0
  sfx.overdrive()
  vfx.triggerLight(pos, 0x52ffff, 3.0)
  shockwave(pos, '#52ffff', 170, 0.55)
  burst(pos, '#ffcf33', 28, 'spark')
  shake = max(shake, 0.52)
  showBanner('超载已开启', `能量无限，持续 ${Math.round(stats.overdriveDur)} 秒`, '伤害 +18%，射速提高，导弹恢复更快', 2.6)
}

function triggerWingmanStrike() {
  if (state.wingmanEnabled === false) { toast('僚机已关闭，可在机库设置里开启', 2.0); return }
  if (wingCool > 0) return
  wingCool = stats.wingStrikeCd
  const heal = stats.wingStrikeHeal
  hp = min(stats.maxHp, hp + heal)
  en = min(stats.maxEn, en + 45)
  const origin = wingman.position.clone()
  const fwd = forward(), right = V(1, 0, 0).applyQuaternion(rig.quaternion), up = V(0, 1, 0).applyQuaternion(rig.quaternion)
  const cands = []
  for (const f of foes) {
    if (!f.o.visible || f.dying > 0) continue
    const d = f.o.position.distanceTo(origin)
    if (d < 290) cands.push({ kind: 'foe', ref: f, score: -d })
  }
  for (const r of relays) {
    if (r.cleared) continue
    const d = r.o.position.distanceTo(origin)
    if (d < 290) cands.push({ kind: 'relay', ref: r, score: -d })
  }
  cands.sort((a, b) => b.score - a.score)
  const count = stats.wingStrikeMissiles
  for (let i = 0; i < count; i++) {
    const m = group(scene, origin.x, origin.y, origin.z)
    m.add(new T.Mesh(missileBodyGeo, mats[0]))
    m.add(new T.Mesh(missileTipGeo, mats[0]))
    const fl = new T.Mesh(missileFlameGeo, missileFlameMat); fl.layers.set(1); m.add(fl)
    const fanX = ((i % 4) - 1.5) * 12 + (rnd() - 0.5) * 4
    const fanY = (i < count / 2 ? 12 : -4) + (rnd() - 0.5) * 4
    const v = fwd.clone().multiplyScalar(34).addScaledVector(right, fanX).addScaledVector(up, fanY)
    m.lookAt(origin.clone().add(v))
    const tgt = cands.length ? cands[i % cands.length] : null
    missiles.push({ o: m, v, tgt, age: 0, life: 4.8, smokeT: 0, fallAim: pos.clone().addScaledVector(fwd, 160) })
  }
  sfx.wingmanStrike()
  vfx.triggerLight(origin, 0x42f4ff, 2.2)
  shockwave(origin, '#42f4ff', 110, 0.44)
  shockwave(pos, '#52ffba', 85, 0.36)
  styleScore = min(260, styleScore + 16)
  callout(origin.clone().add(V(0, 2, 0)), `僚机齐射 ×${count} · 耐久 +${heal}`, '#52ffff')
}

// ============================================================================
// AAA CINEMATIC SET-PIECES, BULLET-TIME, EXECUTION, MULTI-LOCK & FUEL CORES
// ============================================================================
let convoyRaidCd = 0
function triggerConvoyRaid() {
  if (convoyRaidCd > 0) { toast(`再过 ${Math.ceil(convoyRaidCd)} 秒可以拦截下一支舰队`, 1.8); return }
  convoyRaidCd = 30
  const fwd = forward(), right = V(1, 0, 0).applyQuaternion(rig.quaternion)
  const center = pos.clone().addScaledVector(fwd, 175)
  center.y = max(pos.y + 28, sampleFloor(center.x, center.z) + 58)
  spawnFoe({ kind: 'dreadnought', region: currentRegion.id, home: center.clone(), hpBase: 240, scale: 3.65, orbitR: 32, bob: 5, eventTag: true })
  spawnFoe({ kind: 'valkyrie_ace', region: currentRegion.id, home: center.clone().addScaledVector(right, -28).add(V(0, 12, 0)), hpBase: 58, scale: 1.88, orbitR: 26, bob: 5, eventTag: true })
  spawnFoe({ kind: 'valkyrie_ace', region: currentRegion.id, home: center.clone().addScaledVector(right, 28).add(V(0, 12, 0)), hpBase: 58, scale: 1.88, orbitR: 26, bob: 5, eventTag: true })
  spawnFoe({ kind: 'aegis_weaver', region: currentRegion.id, home: center.clone().add(V(0, 18, -16)), hpBase: 32, scale: 1.48, orbitR: 18, bob: 4, eventTag: true })
  shockwave(center, '#ff3460', 210, 0.65)
  vfx.triggerLight(center, 0xff3460, 3.8)
  sfx.bossLaser()
  showBanner('拦截舰队', '敌军战舰正在靠近', '两架王牌战机和一架支援机正在护航', 3.8)
  sayRadio('林岚舰长：「有三架飞机护航。先打那架给敌舰加护盾的支援机！」', false, 6.5)
}
let launchCineT = 0, launchCineDone = false, launchBoomFired = false
let killSlowT = 0, dodgeSlowT = 0, execAnimT = 0, execFrom = V(), execTo = V(), execFoe = null
let eHold = false, eHoldTime = 0, paintedTargets = []
let wasBoostActive = false, wasAiming = false, prevSniperWarning = false, prevSpdKmh = 0, machBoomCd = 0, waterSprayT = 0, grazeCool = 0
const cineCapEl = $('cine-cap')
let cineBarActive = false

function setCineBars(on, caption = '') {
  cineBarActive = !!on
  document.body.classList.toggle('cine', cineBarActive)
  if (cineCapEl) {
    if (caption) cineCapEl.textContent = caption
    cineCapEl.classList.toggle('show', cineBarActive && !!caption)
  }
}

const _panRight = V(), _panDelta = V()
function spatialPan(worldPos) {
  if (!worldPos) return 0
  _panRight.set(1, 0, 0).applyQuaternion(cam.quaternion)
  _panDelta.copy(worldPos).sub(cam.position)
  const d = _panDelta.length()
  if (d < 1) return 0
  return T.MathUtils.clamp(_panDelta.dot(_panRight) / max(12, d), -0.85, 0.85)
}

function triggerKillCam(caption = '目标已击落') {
  killSlowT = max(killSlowT, 1.15)
  chroma.value = max(chroma.value, 0.95)
  setCineBars(true, caption)
}

// Interactive Volatile Fuel Cores scattered around combat sectors (shoot/missile for chain blast!)
const fuelCores = []
const fuelGeo = makeToonGeo(new T.CylinderGeometry(1.15, 1.15, 3.2, 10), 0xff5a28)
const fuelBandGeo = makeToonGeo(new T.CylinderGeometry(1.22, 1.22, 0.65, 10), 0xffd23c)
const fuelGlowMat = new T.MeshBasicMaterial({ color: 0xff9a28, transparent: true, opacity: 0.78, blending: T.AdditiveBlending, depthWrite: false })
const FUEL_SPOTS = [
  [-24, -46], [34, -84], [-68, -124], [82, -138],
  [162, -96], [198, -148], [-152, -112], [-188, -162],
  [44, -228], [-48, -242], [18, -315], [-26, -338],
  [655, -210], [745, -275], [560, -185],
  [-585, -395], [-680, -455], [-745, -525],
  [235, -995], [335, -1140],
]
const _downDir = V(0, -1, 0)
function sampleFloor(x, z) {
  const d = world.distance(V(x, 140, z), _downDir, 140)
  return d < 140 ? 140 - d : 0
}
for (const [fx0, fz0] of FUEL_SPOTS) {
  const fy0 = max(6.5, sampleFloor(fx0, fz0) + 4.8)
  const fg = group(scene, fx0, fy0, fz0)
  fg.add(new T.Mesh(fuelGeo, mats[0]))
  fg.add(new T.Mesh(fuelBandGeo, mats[0]))
  const halo = new T.Mesh(new T.SphereGeometry(1.85, 10, 8), fuelGlowMat)
  halo.layers.set(1)
  fg.add(halo)
  fuelCores.push({ o: fg, halo, baseY: fy0, alive: true, respawnT: 0, phase: rnd() * 6.28 })
}

function detonateFuelCore(fc) {
  if (!fc.alive) return
  fc.alive = false
  fc.o.visible = false
  fc.respawnT = 48
  const p = fc.o.position
  spawnExplosion(p, 1.95)
  burst(p, '#ff6820', 22, 'debris')
  burst(p, '#ffe052', 16, 'spark')
  shockwave(p, '#ff8a24', 145, 0.48)
  vfx.triggerLight(p, 0xff7b24, 3.4)
  sfx.explode(1.55, 'normal', spatialPan(p))
  shake = max(shake, 0.85)
  chroma.value = max(chroma.value, 0.85)
  styleScore = min(260, styleScore + 35)
  callout(p.clone().add(V(0, 3, 0)), '引爆燃料罐 · 评分 +35', '#ffae38', 22)
  const splashR = 24, dmg = stats.weaponDmg * 5.2
  for (const f of foes) {
    if (!f.o.visible || f.dying > 0) continue
    const d = f.o.position.distanceTo(p)
    if (d < splashR) {
      if (f.shield > 0) f.shield = 0
      wound(f, dmg * (1 - d / (splashR * 1.45)), 'fuelcore')
    }
  }
  for (const r of relays) if (!r.cleared && r.o.position.distanceTo(p) < splashR) hitRelay(r, dmg * 0.85)
  for (const other of fuelCores) if (other.alive && other !== fc && other.o.position.distanceTo(p) < 22) detonateFuelCore(other)
}

function findExecuteCandidate() {
  if (!active || launchCineT > 0 || execAnimT > 0) return null
  const fwd = forward()
  let best = null, bestScore = -1
  for (const f of foes) {
    if (!f.o.visible || f.dying > 0 || f.kind === 'boss' || f.kind === 'titan' || f.kind === 'carrier' || f.subBossId) continue
    if (f.shield > 0 || f.hp > f.maxHp * 0.25) continue
    const dv = f.o.position.clone().sub(pos), d = dv.length()
    if (d > 44 || d < 3) continue
    const dot = dv.normalize().dot(fwd)
    if (dot < 0.62) continue
    const sc = dot * 2 - d / 44
    if (sc > bestScore) { bestScore = sc; best = f }
  }
  return best
}

function tryExecute() {
  const cand = findExecuteCandidate()
  if (!cand) return false
  execFoe = cand
  execAnimT = 0.34
  execFrom.copy(pos)
  const dir = cand.o.position.clone().sub(pos).normalize()
  execTo.copy(cand.o.position).addScaledVector(dir, 6.5)
  execTo.y = max(execTo.y, sampleFloor(execTo.x, execTo.z) + 4.5)
  slash = 0.32; slashDur = 0.32; slashCombo = 2
  chroma.value = max(chroma.value, 0.92)
  shake = max(shake, 0.72)
  sfx.executeCleave()
  shockwave(cand.o.position, '#52ffff', 120, 0.42)
  shockwave(cand.o.position, '#ffcf33', 85, 0.32)
  vfx.spawnSonicBoom(pos, dir, 1.35, 0x52ffff)
  vfx.triggerLight(cand.o.position, 0x52ffff, 3.2)
  finalizeKill(cand, 'execute')
  hp = min(stats.maxHp, hp + 240)
  en = min(stats.maxEn, en + 45)
  overdriveCharge = min(100, overdriveCharge + 28)
  styleScore = min(260, styleScore + 45)
  callout(cand.o.position.clone().add(V(0, 3, 0)), '终结成功 · 耐久 +240', '#52ffff', 23)
  return true
}

function start() {
  if (hangar.isOpen() || !launchEl.hidden || victoryOpen || paused) return
  sfx.init()
  active = true; $('help').hidden = true
  refreshTutorialUI()
  if (!openingSent) {
    openingSent = true
    if (activeTrial || activeArena || pos.distanceTo(sandbox.motherportPos) > 110) return
    const ch = getCurrentChapter(state)
    missionPhase = currentPhase()
    if (ch.id === 1 && !state.relaysCleared.length) {
      showBanner('苍穹号', '南湾安全区', '先穿过蓝色圆环练习飞行，再向北飞往断谷', 3.6)
      dispatchOnce('guide_takeoff', '苍穹号：「WASD 移动，空格上升，Shift 加速。试着打下前面的靶机。」', 'vo_launch', 11.5)
    } else if (ch.id === 5) {
      showBanner('主线任务', '飞往北部大坝', '护盾已消失，击败大坝守卫', 3.6)
      sayRadio('林岚舰长：「四座塔都关了。飞到北部大坝，解决大坝守卫。」', 'vo_launch_open', 10, 'linlan')
    } else if (ch.id <= CHAPTERS.length) {
      const relay = RELAY_SITES.find(r => r.id === ch.relay)
      const foe = SUB_BOSS_SITES.find(f => f.id === ch.subBoss)
      const goal = relay && !state.relaysCleared.includes(ch.relay) ? `关闭${relay.name}` : foe ? `击败${foe.name}` : ch.desc
      showBanner(ch.code, ch.zh, goal, 3.6)
    } else {
      showBanner('自由探索', '主线已完成', '按 [G] 打开机库，接悬赏或挑战竞速', 3.6)
    }
  }
}

function openHangar(tab) {
  paused = false; if ($('pause-menu')) $('pause-menu').hidden = true
  active = false; boost = false; eHold = false; paintedTargets = []; tapped.clear(); for (const k in keys) keys[k] = false
  if (document.pointerLockElement) document.exitPointerLock()
  hangarYaw = yaw + 0.72; hangarDrag = false
  hangar.open(pos, activeEvent, tab ?? (activeTrial ? 'trials' : undefined), activeBounty?.def.id || null, !!activeArena, activeTrial?.course.id)
  refreshTutorialUI()
}

function togglePhotoMode(forceOff = false) {
  if (forceOff && !photoMode) return
  if (!photoMode && (hangar.isOpen() || !launchEl.hidden || victoryOpen)) return
  photoMode = forceOff ? false : !photoMode
  document.body.classList.toggle('photo', photoMode)
  const pb = $('photo-bar')
  if (photoMode) {
    active = false; boost = false; eHold = false; paintedTargets = []; tapped.clear(); for (const k in keys) keys[k] = false
    if (document.pointerLockElement) document.exitPointerLock()
    photoYaw = yaw + 0.58; photoPitch = 0.14; photoDist = 11.5; photoDrag = false
    $('help').hidden = true
    if (pb) pb.hidden = false
    sfx.uiClick(true)
  } else {
    if (pb) pb.hidden = true
    photoDrag = false
    sfx.uiClick(false)
    start()
  }
}
if ($('btn-photo-exit')) $('btn-photo-exit').onclick = () => togglePhotoMode(true)
if ($('btn-photo-weather')) $('btn-photo-weather').onclick = () => cycleWeather()
if ($('btn-photo-snap')) {
  $('btn-photo-snap').onclick = () => {
    sfx.uiClick(true)
    const pb = $('photo-bar')
    if (pb) pb.hidden = true
    pipeline.render(scene, cam, performance.now())
    try {
      const a = document.createElement('a')
      a.href = renderer.domElement.toDataURL('image/png')
      a.download = `破空_摄影_${Date.now()}.png`
      a.click()
    } catch {}
    if (pb && photoMode) pb.hidden = false
    toast('截图已保存', 2.0)
  }
}

onkeydown = e => {
  if (hangar.guide) { hangar.guide.key(e); return }
  if (operation) { operation.down(e); return }
  if (!launchEl.hidden || victoryOpen) {
    if (!launchEl.hidden && !e.repeat && (e.code === 'KeyG' || !e.target.closest?.('button'))) {
      if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); $('btn-launch').click() }
      if (e.code === 'KeyG') $('btn-launch-hangar').click()
    }
    return
  }
  if (paused && !['Escape', 'KeyG', 'KeyK'].includes(e.code)) return
  if (paused && e.code === 'KeyK' && !e.repeat) { setPaused(false); togglePhotoMode(); return }
  if (e.code === 'Escape' && $('story-modal') && !$('story-modal').hidden) { $('story-modal').hidden = true; sfx.uiClick(false); return }
  if (e.code === 'KeyK' && !e.repeat) { togglePhotoMode(); return }
  if (photoMode) {
    if (e.code === 'Escape') { togglePhotoMode(true); return }
    if (e.code === 'KeyT' && !e.repeat) { cycleWeather(); return }
    return
  }
  if (e.code === 'Tab' && !hangar.isOpen()) { e.preventDefault(); if (!e.repeat) { start(); triggerScan() } return }
  if (e.code === 'KeyG' && !e.repeat) {
    if (hangar.isOpen()) hangar.close()
    else openHangar()
    return
  }
  if (e.code === 'Escape' && hangar.isOpen()) { hangar.close(); refreshTutorialUI(); return }
  if (hangar.isOpen()) return
  if (e.code === 'Escape' && !e.repeat) {
    if (!launchEl.hidden || victoryOpen) return
    setPaused(!paused)
    return
  }
  if (paused) return
  keys[e.code] = true
  if (e.repeat) return
  if (e.code === 'Digit1') selectSlot(1)
  if (e.code === 'Digit2') selectSlot(2)
  if (e.code === 'Digit3') { if (combatMode !== 'gun') selectSlot(1); else cycleGun() }
  if (e.code === 'Digit7' && activeChoice) { resolveTacticalChoice(0); return }
  if (e.code === 'Digit8' && activeChoice) { resolveTacticalChoice(1); return }
  if (e.code === 'KeyX') { start(); markTutorial('orbital'); triggerOrbitalStrike(); return }
  if (e.code === 'KeyF') {
    if (pos.distanceTo(sandbox.motherportPos) < 65) { openHangar('upgrades'); return }
    const hackTarget = relays.find(r => !r.cleared && r.locked && r.o.position.distanceTo(pos) < 28)
    if (hackTarget) {
      start()
      hackingRelay = hackTarget
      sfx.hackTick(hackTarget.hackProg)
      callout(hackTarget.o.position.clone().add(V(0, 4, 0)), '正在入侵中继塔，请留在 40 米内', '#52ffff', 19)
      return
    }
    start(); if (tryExecute()) markTutorial('dodge'); return
  }
  if (e.code === 'KeyE') {
    start()
    if (missileCool <= 0) { eHold = true; eHoldTime = 0; paintedTargets = [] }
    return
  }
  if (e.code === 'KeyZ') { start(); triggerWingmanStrike(); return }
  if (e.code === 'KeyV') { start(); triggerOverdrive(); return }
  if (e.code === 'KeyJ') { start(); triggerConvoyRaid(); return }
  if (e.code === 'KeyT') { cycleWeather(); return }
  if (e.code === 'KeyR' && combatMode === 'gun') {
    if (loading > 0 && !activeReloadFail) {
      const p = 1 - loading / max(0.01, stats.reloadTime)
      if (quickReloadReady(p)) {
        const n = min(reserve, stats.magSize - mag)
        mag += n; reserve -= n; loading = 0; overchargedMag = true; activeReloadFail = false
        sfx.activeReload(true)
        shockwave(pos, '#ffcf33', 70, 0.30)
        callout(pos.clone().addScaledVector(forward(), 6), '快速换弹成功 · 本弹匣伤害 +25%', '#ffcf33', 19)
      } else {
        activeReloadFail = true; loading += 0.28
        sfx.activeReload(false)
      }
    } else startReload()
  }
  if (e.code === 'KeyO') { const p = pipeline.cyclePreset(); resize(); toast(`画质已切换为${p.zh}`, 2.2); return }
  if (e.code === 'KeyN') { const on = sfx.toggleBgm(); toast(on ? '已开启背景音乐' : '已关闭背景音乐', 1.8) }
  if (e.code === 'KeyM') sfx.toggleMute()
  if (e.code === 'KeyB') showVolumes = !showVolumes
  if (e.code === 'KeyP') $('quality').hidden = !$('quality').hidden
  if (e.code === 'KeyH') $('help').hidden = !$('help').hidden
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC', 'ShiftLeft', 'ControlLeft', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) { start(); if (active && !state.tutorialDone && e.code !== 'ShiftLeft' && e.code !== 'ControlLeft') { tutMoveKeys.add(e.code); if (tutMoveKeys.size >= 2) markTutorial('move') } }
  if (e.code === 'KeyY' && !e.repeat && !operation && launchEl.hidden && !hangar.isOpen() && !state.tutorialDone) { skipTutorial(); return }
  if (e.code === 'KeyQ' && roll <= 0) {
    start(); roll = ROLL; markTutorial('dodge'); if (stats.ronin2) roninStepT = 4.0
    // Battlefield-Style Thermal Countermeasure Flares (Always deploys when off cooldown to spoof incoming homing missiles!)
    let decoyedCount = 0
    if (flareCool <= 0) {
      flareCool = 2.6
      vfx.spawnChaffFlares(pos, vel)
      sfx.chaffPop()
      const flareAnchor = pos.clone().addScaledVector(forward(), -12).add(V((rnd() - 0.5) * 14, -4, (rnd() - 0.5) * 14))
      for (const em of enemyMissiles) {
        if (!em.decoyed && em.o.position.distanceTo(pos) < 135) {
          em.decoyed = true
          em.decoyPos.copy(flareAnchor).add(V((rnd() - 0.5) * 10, (rnd() - 0.5) * 6, (rnd() - 0.5) * 10))
          em.life = min(em.life, 0.78)
          decoyedCount++
        }
      }
      if (decoyedCount > 0) {
        en = min(stats.maxEn, en + 22)
        overdriveCharge = min(100, overdriveCharge + 14 * stats.overdriveGainMul)
        styleScore = min(260, styleScore + 28)
        callout(pos.clone().addScaledVector(forward(), 8), `诱饵引开了 ${decoyedCount} 枚导弹`, '#ffcf33', 22)
        reportContract('dodge_parry', decoyedCount)
      }
    }
    // Check for Perfect Dodge (near enemy projectile, missile, or active sniper lock!)
    const incomingThreat = decoyedCount > 0 || prevSniperWarning || shots.some(s => s.bad && s.o.position.distanceToSquared(pos) < 420)
    if (incomingThreat && dodgeSlowT <= 0) {
      dodgeSlowT = stats.dodgeSlowDur || 1.6
      chroma.value = max(chroma.value, 0.85)
      en = min(stats.maxEn, en + 35)
      overdriveCharge = min(100, overdriveCharge + 18 * stats.overdriveGainMul)
      styleScore = min(260, styleScore + 32)
      if (!state.career) state.career = {}
      state.career.perfectDodges = (state.career.perfectDodges || 0) + 1
      if (stats.counterBlade) { wingCool = max(0, wingCool - 4); shield = min(stats.maxShield, shield + 180) }
      for (const s of shots) {
        if (s.bad && s.o.position.distanceToSquared(pos) < 484) {
          s.v.x += (rnd() - 0.5) * 45; s.v.y += 18 + rnd() * 20; s.v.z += (rnd() - 0.5) * 45
        }
      }
      gamepad.rumble(0.55, 0.75, 180)
      sfx.perfectDodge()
      shockwave(pos, '#52ffff', 95, 0.42)
      if (decoyedCount === 0) callout(pos.clone().addScaledVector(forward(), 8), '闪避成功，已放出诱饵', '#52ffff', 21)
      reportContract('dodge_parry', 1)
      checkAchievements()
    } else if (decoyedCount === 0) {
      sfx.dodge()
    }
  }
}
onkeyup = e => {
  if (operation) { operation.up(e.code); return }
  keys[e.code] = false
  if (e.code === 'KeyE' && eHold) {
    eHold = false
    if (!hangar.isOpen()) { markTutorial('missile'); fireMissileSalvo(paintedTargets) }
    paintedTargets = []
  }
}
onblur = () => { if (operation) { operation.blur(); return } eHold = false; paintedTargets = []; photoDrag = false; tapped.clear(); for (const k in keys) keys[k] = false; active = false }
oncontextmenu = e => e.preventDefault()
onmousedown = e => {
  if (operation) { operation.pointer(e); return }
  if (photoMode) {
    if (e.target.closest('#photo-bar')) return
    photoDrag = true; photoLastX = e.clientX; photoLastY = e.clientY
    return
  }
  if (hangar.isOpen()) {
    if (!hangar.guide && !e.target.closest('.hg-shell')) { hangarDrag = true; hangarLastX = e.clientX }
    return
  }
  if (!launchEl.hidden || victoryOpen || paused) return
  start(); fx.requestPointerLock()?.catch(() => {}); keys[e.button] = true; tapped.add(e.button)
  if (e.button === 0 && active) markTutorial('fire')
}
onmouseup = e => { if (operation) { operation.up(e.button); return } photoDrag = false; hangarDrag = false; keys[e.button] = false }
document.onpointerlockchange = () => { if (!operation && !document.pointerLockElement && !hangar.isOpen() && !photoMode && !paused && launchEl.hidden && !victoryOpen) { active = false; eHold = false; paintedTargets = []; tapped.clear(); keys[0] = keys[2] = false; $('help').hidden = false } }
onmousemove = e => {
  if (operation) { operation.look(e); return }
  if (photoMode) {
    if (!photoDrag) return
    photoYaw -= (e.clientX - photoLastX) * 0.008
    photoPitch = T.MathUtils.clamp(photoPitch + (e.clientY - photoLastY) * 0.006, -0.45, 1.15)
    photoLastX = e.clientX; photoLastY = e.clientY
    return
  }
  if (hangar.isOpen() && hangarDrag) {
    hangarYaw -= (e.clientX - hangarLastX) * 0.01
    hangarLastX = e.clientX
    return
  }
  if (document.pointerLockElement && !hangar.isOpen() && !paused) {
    const uSens = state.settings?.mouseSens || 1.0
    const sens = (1 - 0.42 * aimFactor) * uSens
    yaw -= e.movementX * 0.0023 * sens
    pitch = T.MathUtils.clamp(pitch - e.movementY * 0.002 * sens, -1.13, 1.13)
  }
}
onwheel = e => {
  if (operation) return
  if (photoMode) { photoDist = T.MathUtils.clamp(photoDist + e.deltaY * 0.015, 4.5, 36); return }
  if (!hangar.isOpen() && active) { if (combatMode === 'gun') cycleGun(); else setCombatMode('gun') }
}

function burst(p, c, count, kind = 'spark') {
  for (let i = 0; i < count; i++) {
    const spd = kind === 'smoke' ? 4.5 : kind === 'debris' ? 28 : 22
    particles.push({ p: p.clone(), v: V(rnd() - 0.5, rnd() - 0.5 + (kind === 'smoke' ? 0.45 : 0), rnd() - 0.5).multiplyScalar(spd), c, life: (kind === 'smoke' ? 0.42 : 0.21) + rnd() * (kind === 'smoke' ? 0.38 : 0.33), maxLife: 0.55, kind })
  }
}
function shockwave(p, c, maxR = 72, duration = 0.36) { waves.push({ p: p.clone(), c, age: 0, duration, maxR }) }
function callout(p, text, c, size = 18) { callouts.push({ p: p.clone(), text, c, size, age: 0, duration: size <= 15 ? 0.65 : 1.05 }) }

function startReload() {
  if (loading <= 0 && mag < stats.magSize && reserve > 0) {
    loading = stats.reloadTime * (styleScore >= 140 ? 0.80 : 1.0); activeReloadFail = false; overchargedMag = false; sfx.reloadStart()
  }
}

function makeToonGeo(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone()
  const n = g.attributes.position.count, col = new Float32Array(n * 3)
  const r = ((hex >> 16) & 255) / 255, gr = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255
  for (let i = 0; i < col.length; i += 3) { col[i] = r; col[i + 1] = gr; col[i + 2] = b }
  g.setAttribute('color', new T.BufferAttribute(col, 3))
  return g
}

function spawnExplosion(p, scale = 1) {
  vfx.spawnExplosion(p, scale)
  const dist = pos.distanceTo(p)
  shake = max(shake, min(1.35, scale * 0.52 * max(0.14, 1 - dist / 260)))
}

// Shoulder Homing Micro-Missile Salvo (KeyE — 6 or 10 missiles with Salvo Matrix module!)
const missileBodyGeo = makeToonGeo(new T.CylinderGeometry(0.11, 0.13, 1.15, 8).rotateX(pi / 2), 0xf2e7d3)
const missileTipGeo = makeToonGeo(new T.ConeGeometry(0.12, 0.38, 8).rotateX(pi / 2).translate(0, 0, 0.76), 0xffa826)
const missileFlameGeo = new T.ConeGeometry(0.14, 0.75, 8).rotateX(-pi / 2).translate(0, 0, -0.9)
const missileFlameMat = new T.MeshBasicMaterial({ color: 0xffb830, transparent: true, opacity: 0.92, blending: T.AdditiveBlending, depthWrite: false })

function fireMissileSalvo(customTargets = []) {
  if (missileCool > 0) return
  const fwd = forward(), right = V(1, 0, 0).applyQuaternion(rig.quaternion), up = V(0, 1, 0).applyQuaternion(rig.quaternion)
  const cands = []
  if (customTargets && customTargets.length > 0) {
    for (const ct of customTargets) cands.push(ct)
  } else {
    for (const f of foes) {
      if (!f.o.visible || f.dying > 0) continue
      const dv = f.o.position.clone().sub(pos), d = dv.length()
      if (d < 185 && dv.normalize().dot(fwd) > 0.90) cands.push({ kind: 'foe', ref: f, score: dv.dot(fwd) - d * 0.0015 })
    }
    for (const r of relays) {
      if (r.cleared) continue
      const dv = r.o.position.clone().sub(pos), d = dv.length()
      if (d < 185 && dv.normalize().dot(fwd) > 0.90) cands.push({ kind: 'relay', ref: r, score: dv.dot(fwd) - d * 0.0015 })
    }
    cands.sort((a, b) => b.score - a.score)
  }
  const origin = arsenal.getMissileWorld(V())
  const count = stats.missileCount
  for (let i = 0; i < count; i++) {
    const m = group(scene, origin.x, origin.y, origin.z)
    m.add(new T.Mesh(missileBodyGeo, mats[0]))
    m.add(new T.Mesh(missileTipGeo, mats[0]))
    const fl = new T.Mesh(missileFlameGeo, missileFlameMat); fl.layers.set(1); m.add(fl)
    const fanX = ((i % 5) - 2) * 14 + (rnd() - 0.5) * 4
    const fanY = (i < count / 2 ? 15 : 6) + (rnd() - 0.5) * 4
    const v = fwd.clone().multiplyScalar(28).addScaledVector(right, fanX).addScaledVector(up, fanY)
    m.lookAt(origin.clone().add(v))
    const tgt = cands.length ? cands[i % cands.length] : null
    missiles.push({ o: m, v, tgt, age: 0, life: 4.8, smokeT: 0, fallAim: pos.clone().addScaledVector(fwd, 150) })
  }
  missileCool = overdriveTime > 0 ? 4.8 : stats.missileCd
  arsenal.triggerMissileKick()
  sfx.missileLaunch(count)
  shake = max(shake, 0.24)
  callout(origin.clone().addScaledVector(fwd, 6), customTargets.length ? `多目标导弹 ×${count}` : cands.length ? `追踪导弹 ×${count}` : `导弹 ×${count}`, '#ffb830')
}

// Enemy Homing Missiles & Battlefield-Style RWR Lock / Thermal Countermeasure State
const enemyMissiles = []
let rwrLocking = 0, rwrBeepT = 0, flareCool = 0, blastGrace = 0
const enemyMissileTipGeo = makeToonGeo(new T.ConeGeometry(0.16, 0.48, 8).rotateX(pi / 2).translate(0, 0, 0.78), 0xff2848)
const enemyMissileFlameMat = new T.MeshBasicMaterial({ color: 0xff2d4a, transparent: true, opacity: 0.96, blending: T.AdditiveBlending, depthWrite: false })

function applyBlastDamage(origin, radius, dmg, { hitFoes = false, hitPlayer = false, exclude = null, source = 'blast' } = {}) {
  if (hitFoes) {
    for (const f of foes) {
      if (!f.o.visible || f.dying > 0 || f === exclude) continue
      const d = max(0, f.o.position.distanceTo(origin) - (f.hitBound || 4) * 0.45)
      if (d < radius) {
        const falloff = max(0.32, 1 - (d / radius) * 0.72)
        wound(f, dmg * falloff, source)
      }
    }
    for (const r of relays) {
      if (r.cleared) continue
      const d = r.o.position.distanceTo(origin)
      if (d < radius) hitRelay(r, dmg * max(0.35, 1 - (d / radius) * 0.65))
    }
    for (const orb of [...resonanceOrbs]) {
      if (orb.alive && orb.o.position.distanceTo(origin) < radius) hitResonanceOrb(orb, dmg * 0.9)
    }
    for (const tt of trainingTargets) {
      if (tt.alive && tt.o.position.distanceTo(origin) < radius) hitTrainingTarget(tt, dmg)
    }
    for (const fc of fuelCores) if (fc.alive && fc.o.position.distanceTo(origin) < radius) detonateFuelCore(fc)
    for (const c of crystals) if (!c.mined && c.o.position.distanceTo(origin) < radius * 0.85) hitCrystal(c, dmg)
    for (const pm of [...plasmaMines]) if (pm.o.position.distanceTo(origin) < radius * 0.9) detonatePlasmaMine(pm, true)
  }
  if (hitPlayer && roll <= 0) {
    const dp = pos.distanceTo(origin)
    if (dp < radius) {
      const falloff = max(0.35, 1 - (dp / radius) * 0.68)
      const stackMul = blastGrace > 0 ? 0.35 : 1.0
      blastGrace = 0.22
      applyPlayerDamage(dmg * falloff * stackMul, origin)
    }
  }
}

function fireEnemyMissiles(origin, count = 2, shooter = null) {
  const toPlayer = pos.clone().sub(origin).normalize()
  const right = V(0, 1, 0).cross(toPlayer).normalize()
  for (let i = 0; i < count; i++) {
    const m = group(scene, origin.x, origin.y, origin.z)
    m.add(new T.Mesh(missileBodyGeo, mats[0]))
    m.add(new T.Mesh(enemyMissileTipGeo, mats[0]))
    const fl = new T.Mesh(missileFlameGeo, enemyMissileFlameMat); fl.layers.set(1); m.add(fl)
    m.scale.setScalar(1.35)
    const fan = (i - (count - 1) / 2) * 14
    const v = toPlayer.clone().multiplyScalar(28).addScaledVector(right, fan).add(V(0, 8 + (i % 2) * 5, 0))
    m.lookAt(origin.clone().add(v))
    enemyMissiles.push({ o: m, v, age: 0, life: 6.5, smokeT: 0, decoyed: false, decoyPos: V(), shooter })
  }
  sfx.missileLaunch(count)
  callout(origin.clone().add(V(0, 3.5, 0)), `⚠ ${count} 枚追踪导弹来袭`, '#ff2e50', 20)
}

function detonateMissile(m) {
  const p = m.o.position
  spawnExplosion(p, 1.25)
  burst(p, '#ff7a24', 12, 'debris'); burst(p, '#ffd84d', 8, 'spark'); shockwave(p, '#ff942e', 92, 0.38)
  sfx.explode(1.08, 'missile', spatialPan(p))
  const dmg = stats.weaponDmg * 1.18 * (stats.skillDmgMul || 1) * (overdriveTime > 0 ? 1.18 : 1)
  applyBlastDamage(p, 9.5, dmg, { hitFoes: true, source: 'missile' })
  // Arc Protocol 2pc OR Exotic MJOLNIR COIL triggers Chain Lightning storm on missile impact!
  if (stats.arc2 || stats.exoticId === 'mjolnir_coil') {
    triggerArcJolt(p, dmg * (stats.exoticId === 'mjolnir_coil' ? 1.15 : 0.72), null)
  }
}

function updateMissiles() {
  for (let i = missiles.length - 1; i >= 0; i--) {
    const m = missiles[i], p = m.o.position, prev = p.clone()
    m.age += dt; m.life -= dt
    let goal = m.fallAim
    if (m.tgt) {
      if (m.tgt.kind === 'foe' && m.tgt.ref.o.visible && m.tgt.ref.dying <= 0) goal = m.tgt.ref.o.position
      else if (m.tgt.kind === 'relay' && !m.tgt.ref.cleared) goal = m.tgt.ref.o.position
    }
    if (m.age > 0.20) {
      const desired = goal.clone().sub(p).normalize().multiplyScalar(122)
      m.v.lerp(desired, 1 - Math.exp(-8.8 * dt))
    } else m.v.multiplyScalar(1 + dt * 1.4)
    p.addScaledVector(m.v, dt)
    m.o.lookAt(p.clone().add(m.v))
    if ((m.smokeT -= dt) <= 0) {
      m.smokeT = 0.036
      burst(p, '#d8cfc2', 1, 'smoke')
    }
    const stepLen = prev.distanceTo(p)
    const goalHitR = m.tgt?.kind === 'foe' ? max(5.2, (m.tgt.ref.hitBound || 5) * 0.62) : 4.8
    let hitWall = m.life <= 0 || p.y <= 0.2 || p.distanceTo(goal) < goalHitR
    if (!hitWall && stepLen > 0 && world.distance(prev, m.v.clone().normalize(), stepLen) < stepLen) hitWall = true
    if (!hitWall) {
      for (const f of foes) { if (f.o.visible && f.dying <= 0 && f.o.position.distanceTo(p) < max(4.8, (f.hitBound || 4.8) * 0.62)) { hitWall = true; break } }
    }
    if (hitWall) {
      detonateMissile(m)
      scene.remove(m.o); missiles.splice(i, 1)
    }
  }
}

function bullet(p, dir, bad, opts = {}) {
  const wId = opts.weapon || 'pulse'
  const o = add(scene, vfx.createProjectileMesh(wId, bad))
  const d = dir.clone()
  let spd = bad ? (opts.speed || 122) : (opts.speed || 162)
  if (bad && bad !== 'sniper') {
    // Realistic supersonic gunfire speed (115-145 m/s) + natural ballistic dispersion & crisp tracer flash!
    spd = max(190, spd * 4.4)
    const disp = opts.spread ?? 0.032
    d.x += (rnd() - 0.5) * disp; d.y += (rnd() - 0.5) * disp; d.z += (rnd() - 0.5) * disp; d.normalize()
    vfx.spawnTracerStreak(p, d, 'enemy', 62)
  } else if (bad === 'sniper') {
    spd = max(210, spd)
  }
  o.position.copy(p); o.lookAt(p.clone().add(d))
  shots.push({
    o, v: d.multiplyScalar(spd), speed: spd,
    bad, dmg: opts.dmg || 1, weapon: wId, life: bad ? 2.8 : 3.5,
    shooter: opts.shooter || null, homingTarget: opts.homingTarget || null,
    homing: opts.homing || 0, hitR: opts.hitR || 0.65, proxR: opts.proxR || 0,
    explosive: !!opts.explosive, blastR: opts.blastR || 12.5, blastDmg: opts.blastDmg || 135,
    pierce: !!opts.pierce, hitSet: opts.pierce ? new Set() : null,
  })
}

function awardLoot(p, alloyGain, coreGain = 0, labelText = '', xpGain = 0, zoneId = null) {
  const st = getStyleTier(styleScore)
  const zTier = getRegionTier(zoneId || currentRegion?.id || 'canyon')
  const mul = (1 + (state.threatLevel - 1) * 0.35) * stats.lootMul * zTier.lootMul * (1 + st.bonus / 100)
  const a = Math.round(alloyGain * mul)
  const xpFinal = Math.round(xpGain * (0.75 + zTier.lootMul * 0.25))
  state.alloy += a; state.cores += coreGain
  if (!state.career) state.career = {}
  state.career.totalAlloyEarned = (state.career.totalAlloyEarned || 0) + a
  if (xpFinal > 0) addXP(xpFinal)
  saveProgress(state)
  const tierTag = zTier.tier >= 2 ? ` [${zTier.tier} 级]` : ''
  const msg = (labelText ? labelText + tierTag + '  ' : '') + (a ? `+${a} 合金` : '') + (coreGain ? `  +${coreGain} 晶核` : '')
  if (msg) callout(p, msg, coreGain ? '#52ffff' : '#ffcf33')
}

function triggerSolarisSplash(p, baseDmg, directFoe = null) {
  shockwave(p, '#62fff4', 120, 0.38)
  vfx.triggerLight(p, 0x62fff4, 2.3)
  vfx.spawnImpactFlare(p, 0x62fff4, 2.2)
  burst(p, '#62fff4', 10, 'spark')
  sfx.explode(0.84, 'missile')
  const splashR = 6.8
  for (const f of foes) {
    if (!f.o.visible || f.dying > 0 || f === directFoe) continue
    const d = f.o.position.distanceTo(p)
    if (d < splashR) wound(f, baseDmg * 0.42 * (1 - d / (splashR * 1.35)), 'solaris')
  }
  for (const r of relays) if (!r.cleared && r.o.position.distanceTo(p) < splashR) hitRelay(r, baseDmg * 0.45)
  for (const c of crystals) if (!c.mined && c.o.position.distanceTo(p) < splashR * 0.85) hitCrystal(c, baseDmg * 0.55)
}

function triggerSingularityVortex(p, baseDmg) {
  shockwave(p, '#c266ff', 110, 0.40)
  sfx.explode(0.76, 'missile')
  let tickAcc = 0
  vfx.spawnSingularityVortex(p, (center, vdt) => {
    tickAcc += vdt
    const pullR = 16
    for (const f of foes) {
      if (!f.o.visible || f.dying > 0) continue
      const d = f.o.position.distanceTo(center)
      if (d < pullR && d > 2.2) {
        if (f.kind !== 'turret' && f.kind !== 'boss' && f.kind !== 'dreadnought' && f.kind !== 'cruiser' && f.kind !== 'titan' && f.kind !== 'carrier') {
          _foePrev.copy(f.o.position)
          const toC = center.clone().sub(f.o.position).normalize()
          f.o.position.addScaledVector(toC, vdt * 12.0)
          resolveSolidPoint(world, _foePrev, f.o.position, foeClearance(f.kind, f.o.scale.x), terrainHeight)
          f.aiPos.copy(f.o.position)
        }
        if (tickAcc >= 0.34) wound(f, baseDmg * 0.14, 'singularity')
      }
    }
    if (tickAcc >= 0.34) tickAcc = 0
  }, center => {
    sfx.vortexImplode()
    shockwave(center, '#d47cff', 130, 0.46)
    shake = max(shake, min(0.72, 0.72 - pos.distanceTo(center) / 220))
    gamepad.rumble(0.55, 0.42, 180)
    const impR = 11.0
    for (const f of foes) {
      if (!f.o.visible || f.dying > 0) continue
      const d = f.o.position.distanceTo(center)
      if (d < impR) {
        wound(f, baseDmg * 0.75 * (1 - d / (impR * 1.35)), 'singularity')
      }
    }
    for (const r of relays) if (!r.cleared && r.o.position.distanceTo(center) < impR) hitRelay(r, baseDmg * 0.65)
  })
}

function finalizeKill(f, source = 'gun') {
  if (!f.o.visible) return // A chained elemental effect may already have resolved this kill.
  if (f.beam) f.beam.hide()
  const pan = spatialPan(f.o.position)
  if (!state.career) state.career = {}
  const isBossTier = f.kind === 'boss' || f.kind === 'dreadnought' || f.kind === 'titan' || f.kind === 'carrier' || f.kind === 'cruiser' || !!f.subBossId
  const isLargeBlast = isBossTier || f.kind === 'heavy' || f.kind === 'gunship' || f.kind === 'vanguard' || f.kind === 'valkyrie_ace' || f.kind === 'bomber' || f.kind === 'artillery_barge'
  // Aegis Weaver Tactical EMP Backlash: destroying a Weaver shatters its linked warship's shield & staggers it!
  if (f.kind === 'aegis_weaver') {
    state.career.weaversDown = (state.career.weaversDown || 0) + 1
    if (f.supportTarget?.o.visible && f.supportTarget.dying <= 0) {
      const ally = f.supportTarget
      ally.shield = 0; if (ally.shieldMesh) ally.shieldMesh.visible = false
      if (ally.staggerImmuneT <= 0) {
        const isCol = ally.kind === 'boss' || ally.kind === 'dreadnought' || ally.kind === 'cruiser' || ally.kind === 'titan' || ally.kind === 'carrier'
        ally.staggerT = max(ally.staggerT, 2.1); ally.staggerImmuneT = 7.0; ally.acs = 0
        ally.staggerBank = (rnd() < 0.5 ? -1 : 1) * (isCol ? 0.34 : 0.52)
        ally.staggerVel.copy(ally.o.position).sub(pos).normalize().multiplyScalar(isCol ? 9.5 : 16.0)
      }
      shockwave(ally.o.position, '#42f8ff', 120, 0.44)
      vfx.triggerLight(ally.o.position, 0x42f8ff, 2.4)
      sfx.staggerBreak()
      callout(ally.o.position.clone().add(V(0, 4, 0)), '支援中断，敌人失去护盾', '#52ffff', 21)
      wound(ally, stats.weaponDmg * 1.5, 'blast')
    }
    f.supportTarget = null
  }
  if (isBossTier) {
    sfx.explode(f.kind === 'boss' ? 1.85 : 1.55, 'normal', pan)
    vfx.spawnChainExplosion(f.o.position, f.kind === 'boss' ? 2.2 : 1.85, () => sfx.explode(1.1, 'normal', spatialPan(f.o.position)))
    shake = max(shake, f.kind === 'boss' ? 1.25 : 0.95)
    triggerKillCam(f.isApex && f.kind === 'boss' ? '重型指挥舰已击毁' : f.kind === 'boss' ? `${f.subBossName || '大坝守卫'}已击毁` : f.kind === 'dreadnought' ? '重型战舰已击毁' : f.kind === 'cruiser' ? '巡洋舰已击毁' : f.kind === 'carrier' ? '无人机母舰已击毁' : `${f.subBossName || '攻城舰'}已击毁`)
  } else {
    sfx.explode(isLargeBlast ? 1.28 : 1.0, 'normal', pan)
    spawnExplosion(f.o.position, isLargeBlast ? 1.48 : 1.05)
    if (isLargeBlast) chroma.value = max(chroma.value, 0.52)
  }
  f.o.visible = false; f.dying = 0
  if (isLargeBlast) {
    applyBlastDamage(f.o.position, isBossTier ? 28 : 17, isBossTier ? stats.weaponDmg * 4.5 : stats.weaponDmg * 2.4, { hitFoes: true, exclude: f, source: 'blast' })
  }
  heat++; combo = 5.5; state.totalKills++; runKills++
  orbitalCool = max(0, orbitalCool - 3.0)
  hitMark.t = 0.34; hitMark.kind = 'kill'
  sfx.killConfirm(heat)
  gamepad.rumble(isBossTier ? 0.9 : 0.45, 0.6, isBossTier ? 280 : 120)
  const foeLabel = f.subBossName || ({ boss: '大坝守卫', dreadnought: '重型战舰', valkyrie_ace: '王牌战机', titan: '攻城舰', carrier: '无人机母舰', cruiser: '巡洋舰', artillery_barge: '重炮舰', aegis_weaver: '支援机', gunship: '炮艇', vanguard: '重甲机', heavy: '护盾机', sniper: '狙击机', interceptor: '拦截机', bomber: '布雷舰', berserker: '近战机', turret: '防空炮', hunter: '无人机' }[f.kind] || '敌机')
  const srcLabel = source === 'melee' || source === 'execute' ? '光刃' : source === 'missile' ? '导弹' : source === 'singularity' ? '重力炮' : source === 'blast' ? '爆炸' : stats.weapon.zh
  pushKillFeed(`[${srcLabel}] 击毁${foeLabel}${heat >= 2 ? ` · ${heat}连击` : ''}`, isBossTier ? '#ffcf33' : heat >= 3 ? '#ff5884' : '#52f8ff')
  state.career.maxHeat = max(state.career.maxHeat || 0, heat)
  if (heat === 5 && radioTimer <= 0 && state.wingmanEnabled !== false) {
    sayRadio('影隼：「一口气打下五架！侧面交给我，你继续往前。」', false, 4.5)
  }
  if (atmosphere.uRain.value > 0.5) { state.stormKills = (state.stormKills || 0) + 1; reportContract('storm_kill', 1) }
  if (overdriveTime > 0) reportContract('overdrive_kill', 1)
  if (source === 'melee' || source === 'execute') { state.career.bladeKills = (state.career.bladeKills || 0) + 1; reportContract('blade_kill', 1) }
  if (source === 'missile') reportContract('missile_kill', 1)
  reportContract('kill', 1)
  if (f.kind === 'heavy' || f.kind === 'gunship' || f.kind === 'vanguard' || f.kind === 'valkyrie_ace' || f.kind === 'cruiser' || f.kind === 'dreadnought' || f.kind === 'sniper' || f.kind === 'titan' || f.kind === 'carrier' || f.kind === 'boss') reportContract('elite_kill', 1)

  styleScore = min(260, styleScore + (f.kind === 'boss' ? 95 : isBossTier ? 72 : (f.kind === 'gunship' || f.kind === 'vanguard' || f.kind === 'heavy') ? 38 : f.kind === 'sniper' ? 26 : 18))
  if (overdriveTime <= 0) overdriveCharge = min(100, overdriveCharge + (f.kind === 'boss' ? 60 : isBossTier ? 45 : (f.kind === 'gunship' || f.kind === 'vanguard' || f.kind === 'heavy') ? 24 : 12) * stats.overdriveGainMul)
  if (stats.killShieldGain > 0) shield = min(stats.maxShield, shield + stats.killShieldGain)
  // Bulwark 2pc: Grant Void Overshield (+22% shield, up to 125% maxShield) on kills!
  if (stats.bulwark2) shield = min(Math.round(stats.maxShield * 1.25), shield + Math.round(stats.maxShield * 0.22))
  // Arc Protocol 3pc: Refund 32% missile cooldown & overdrive on kills!
  if (stats.arc3) { missileCool = max(0, missileCool - stats.missileCd * 0.32); if (overdriveTime <= 0) overdriveCharge = min(100, overdriveCharge + 10) }
  // Exotic NAMELESS BLADE: Blade kill stacks Iaido (+30% up to 3x) & restores shield/energy!
  if ((source === 'melee' || source === 'execute') && stats.exoticId === 'nameless_blade') {
    iaidoStacks = min(3, iaidoStacks + 1); iaidoDecayT = 10.0
    shield = min(stats.maxShield, shield + Math.round(stats.maxShield * 0.28))
    en = min(stats.maxEn, en + 45)
    callout(pos.clone().addScaledVector(forward(), 5), `连斩 ${iaidoStacks} 次，光刃伤害 +${iaidoStacks * 30}%`, '#d072ff', 18)
  }
  clearOwnerOrbs(f)
  if (source === 'melee' || source === 'execute' || stats.killHpGain >= 160) {
    en = min(stats.maxEn, en + stats.killEnGain)
    if (stats.killHpGain) hp = min(stats.maxHp, hp + stats.killHpGain)
  }
  // Burst physical 3D magnet salvage shards (extra bonus Alloy + Nano-Repair on kills!)
  spawnPhysicalLoot(f.o.position, isBossTier ? 110 : isLargeBlast ? 48 : 22, (isBossTier && getRegionTier(f.region).tier >= 4) ? 1 : 0, isLargeBlast ? 220 : 100)
  const surgeMul = activeEvent?.kind === 'surge' ? 2 : 1
  shockwave(f.o.position, f.kind === 'boss' ? '#ff2d55' : (f.kind === 'titan' || f.kind === 'carrier') ? '#52ffff' : '#ff8c2e', f.kind === 'boss' ? 190 : isBossTier ? 160 : 96, 0.48)
  if (f.isApex && f.kind === 'boss') {
    state.career.apexKills = (state.career.apexKills || 0) + 1
    f.respawn = -1
    if (state.waypoint?.id === 'apex_raid') state.waypoint = null
    sfx.fanfare()
    awardLoot(f.o.position, APEX_RAID_DEF.rewardAlloy, APEX_RAID_DEF.rewardCores, '击毁重型指挥舰', APEX_RAID_DEF.xp)
    showBanner('挑战完成', '重型指挥舰已击毁', `获得 ${APEX_RAID_DEF.rewardAlloy} 合金和 ${APEX_RAID_DEF.rewardCores} 晶核`, 4.2)
  } else if (f === boss) {
    state.campaignDamCleared = true; state.bossKills++; f.respawn = 100; missionPhase = 3; victoryTimer = 2.0
    awardLoot(f.o.position, 280, 4, '击败大坝守卫', 320)
    showBanner('任务完成', '大坝守卫已被击败', '北部大坝的封锁已解除', 3.4)
    const ch5 = CHAPTERS.find(c => c.id === 5)
    if (ch5?.commsClear?.length) queueStoryComms(ch5.commsClear, 5)
    else sayRadio('林岚舰长：「五十年的封锁终于结束了。走，回苍穹号！」', 'vo_boss_down', 12)
  } else if (f.arenaTag && f.kind === 'boss') {
    // Round 3 pays once, after the entire squad is down.
    f.respawn = -1
    saveProgress(state)
  } else if (f.subBossId && f.subBossDef) {
    const sb = f.subBossDef
    f.respawn = -1
    if (!state.subBossesCleared) state.subBossesCleared = []
    if (!state.subBossesCleared.includes(sb.id)) state.subBossesCleared.push(sb.id)
    if (state.waypoint?.id === sb.id) state.waypoint = null
    sfx.fanfare()
    awardLoot(f.o.position, sb.rewardAlloy, sb.rewardCores, `击败${sb.name}`, sb.xp)
    showBanner(`第 ${sb.chapter} 章完成`, `击败${sb.name}`, `获得 ${sb.rewardAlloy} 合金和 ${sb.rewardCores} 晶核`, 3.8)
    const chDef = CHAPTERS.find(c => c.subBoss === sb.id)
    if (chDef?.commsClear?.length) queueStoryComms(chDef.commsClear, chDef.id)
    else sayRadio(`林岚舰长：「${sbDefName(sb)}被击毁了。去下一个目标吧。」`, 'vo_event_clear', 9)
  } else if (f.kind === 'carrier') {
    f.respawn = -1
    state.career.carriersDown = (state.career.carriersDown || 0) + 1
    awardLoot(f.o.position, 185, 2 * surgeMul, '击毁无人机母舰', 180)
  } else if (f.kind === 'artillery_barge') {
    f.respawn = (f.eventTag || f.bountyTag || f.arenaTag) ? -1 : 240
    awardLoot(f.o.position, 128, 2 * surgeMul, '击毁重炮舰', 145 * surgeMul, f.region)
  } else if (f.kind === 'aegis_weaver') {
    f.respawn = (f.eventTag || f.bountyTag || f.arenaTag) ? -1 : 220
    awardLoot(f.o.position, 72, 1 * surgeMul, '击落支援机，护盾已断开', 90 * surgeMul, f.region)
  } else if (f.kind === 'dreadnought') {
    f.respawn = (f.eventTag || f.bountyTag || f.arenaTag) ? -1 : 320
    state.career.dreadnoughtsDown = (state.career.dreadnoughtsDown || 0) + 1
    awardLoot(f.o.position, 520, 6 * surgeMul, '击毁重型战舰', 340 * surgeMul, f.region)
  } else if (f.kind === 'valkyrie_ace') {
    f.respawn = (f.eventTag || f.bountyTag || f.arenaTag) ? -1 : 240
    awardLoot(f.o.position, 145, 2 * surgeMul, '击落王牌战机', 160 * surgeMul, f.region)
  } else if (f.kind === 'cruiser') {
    f.respawn = (f.eventTag || f.bountyTag || f.arenaTag) ? -1 : 260
    awardLoot(f.o.position, 165, 2 * surgeMul, '击毁巡洋舰', 165, f.region)
  } else if (f.kind === 'gunship') {
    f.respawn = (f.eventTag || f.bountyTag || f.arenaTag) ? -1 : 220
    awardLoot(f.o.position, 78, 1 * surgeMul, '击落炮艇', 88 * surgeMul)
  } else if (f.kind === 'vanguard') {
    f.respawn = (f.eventTag || f.bountyTag || f.arenaTag) ? -1 : 220
    awardLoot(f.o.position, 92, 1 * surgeMul, '击落重甲机', 100 * surgeMul)
  } else if (f.kind === 'titan') {
    f.respawn = -1
    awardLoot(f.o.position, 145, 2 * surgeMul, '击毁攻城舰', 140)
  } else if (f.kind === 'bomber') {
    f.respawn = (f.eventTag || f.bountyTag || f.arenaTag) ? -1 : 210
    awardLoot(f.o.position, 66, 1 * surgeMul, '击毁布雷舰', 75 * surgeMul)
  } else if (f.kind === 'berserker') {
    f.respawn = (f.eventTag || f.bountyTag || f.arenaTag) ? -1 : 210
    awardLoot(f.o.position, 62, 1 * surgeMul, '击落近战机', 70 * surgeMul)
  } else if (f.kind === 'interceptor') {
    f.respawn = (f.eventTag || f.bountyTag || f.arenaTag) ? -1 : 200
    awardLoot(f.o.position, 38, surgeMul > 1 ? 1 : 0, heat > 1 ? '连续击落 ×' + heat : '击落拦截机', 42 * surgeMul)
  } else if (f.kind === 'heavy') {
    f.respawn = (f.eventTag || f.bountyTag || f.arenaTag) ? -1 : 210
    awardLoot(f.o.position, 54, 1 * surgeMul, heat > 1 ? '连续击落 ×' + heat : '击落护盾机', 65 * surgeMul)
  } else if (f.kind === 'sniper') {
    f.respawn = (f.eventTag || f.bountyTag || f.arenaTag) ? -1 : 210
    awardLoot(f.o.position, 44, 1 * surgeMul, '击落狙击机', 55 * surgeMul)
  } else if (f.kind === 'turret') {
    f.respawn = 240
    awardLoot(f.o.position, 48, 0, '摧毁防空炮', 50)
  } else {
    f.respawn = (f.eventTag || f.bountyTag || f.arenaTag) ? -1 : 200
    awardLoot(f.o.position, (f.eventTag || f.bountyTag || f.arenaTag) ? 38 : 22, surgeMul > 1 ? 1 : 0, heat > 1 ? '连续击落 ×' + heat : '击落敌机', 25 * surgeMul)
  }
  checkAchievements()
}

function sbDefName(sb) { return sb.name.split('·')[0].trim() }

const _wpTmp = V()
function wound(f, dmg, source = 'gun', isWeakpoint = false) {
  if (!f.o.visible || f.dying > 0) return
  if (f === boss && innerRemaining() > 0) {
    sfx.blockedHit(); burst(f.o.position, '#ff2b55', 6, 'spark')
    callout(f.o.position, `还有 ${innerRemaining()} 座中继塔在给大坝供电`, '#ff4666')
    return
  }
  // Destiny 2 Resonance Shield Phase Immunity (break orbiting golden Resonance Orbs to open 1.85x-2.0x DPS Window!)
  if (f.resImmune) {
    const leftOrbs = resonanceOrbs.filter(o => o.owner === f && o.alive).length
    if (leftOrbs > 0) {
      sfx.blockedHit(); burst(f.o.position, '#ffcf38', 5, 'spark')
      callout(f.o.position, `先打掉剩下的 ${leftOrbs} 个护盾节点`, '#ffdf48', 17)
      return
    }
    f.resImmune = false
  }
  const hitKind = source === 'melee' ? 'melee' : f.shield > 0 ? 'shield' : 'armor'
  const isGunHit = source === 'pulse' || source === 'scatter' || source === 'railgun' || source === 'vulcan' || source === 'solaris' || source === 'singularity' || source === 'burst_rifle' || source === 'gauss_cannon' || source === 'gun'
  const stagMul = f.staggerT > 0 ? (stats.staggerCritMul || 1.30) : 1
  const dpsWinMul = (f.dpsWindowT || 0) > 0 ? (f.kind === 'boss' ? 2.0 : 1.85) : 1
  const voidWeakMul = (f.voidWeakenT || 0) > 0 ? 1.25 : 1
  // Striker 2pc stacking damage (+2.5% per stack up to 25) + Nameless Blade Iaido (+30% per stack)
  const strikerMul = (stats.striker2 && isGunHit) ? (1 + strikerStacks * 0.025) : 1
  const iaidoMul = (source === 'melee' && iaidoStacks > 0) ? (1 + iaidoStacks * 0.30) : 1
  // Critical hit roll (Division 2 Red Core + Ronin Shadow Step + Survey Scan + Style Rank SS/SSS +12% crit!)
  const effCritChance = (stats.critChance || 0.12) + (roninStepT > 0 ? 0.45 : 0) + (scanMarkTime > 0 && stats.surveyCrit ? 0.15 : 0) + (styleScore >= 195 ? 0.12 : 0)
  const rolledCrit = isWeakpoint || ((source !== 'arc_jolt' && source !== 'solar_ign' && source !== 'blast') && (f.staggerT > 0 || (f.dpsWindowT || 0) > 0 || rnd() < effCritChance))
  const critMul = isWeakpoint ? max(1.65, stats.critDmg || 1.45) : rolledCrit ? (stats.critDmg || 1.45) : 1.0

  let actual = dmg * (scanMarkTime > 0 ? stats.scanBonus : 1) * (overdriveTime > 0 ? 1.18 : 1) * (dodgeSlowT > 0 ? stats.dodgeDmgBonus : 1) * stagMul * dpsWinMul * voidWeakMul * strikerMul * iaidoMul * critMul
  if (f.supportedBy?.o.visible && f.supportedBy.dying <= 0) actual *= 0.70
  if (f.kind === 'heavy' || f.kind === 'sniper' || f.kind === 'bomber' || f.kind === 'berserker' || f.kind === 'gunship' || f.kind === 'vanguard' || f.kind === 'valkyrie_ace' || f.kind === 'artillery_barge' || f.kind === 'aegis_weaver' || f.kind === 'cruiser' || f.kind === 'dreadnought' || f.kind === 'titan' || f.kind === 'carrier' || f.kind === 'boss') actual *= stats.eliteDmgMul

  // Striker 2pc stack buildup on gun hits!
  if (stats.striker2 && isGunHit) {
    strikerStacks = min(25, strikerStacks + (source === 'scatter' ? 1 : 2))
    strikerDecayT = 4.8
  }
  // Ronin 3pc Volatile Void detonation when hitting a volatile target!
  if (f.volatile && source !== 'solar_ign' && source !== 'arc_jolt' && source !== 'blast') {
    f.volatile = false
    shockwave(f.o.position, '#c26cff', 115, 0.42)
    vfx.triggerLight(f.o.position, 0xc26cff, 2.2)
    callout(f.o.position.clone().add(V(0, 4, 0)), '连环爆炸', '#d888ff', 19)
    applyBlastDamage(f.o.position, 16, stats.weaponDmg * 2.2 * (stats.skillDmgMul || 1), { hitFoes: true, exclude: f, source: 'blast' })
  }

  let shieldBroke = false
  let acsBroke = false
  const isColossalFoe = f.kind === 'boss' || f.kind === 'dreadnought' || f.kind === 'cruiser' || f.kind === 'titan' || f.kind === 'carrier'
  if (f.shield > 0) {
    const wepEl = WEAPONS[source]?.element
    if (source === 'melee' || source === 'scatter' || source === 'railgun' || source === 'gauss_cannon' || source === 'missile' || source === 'solaris' || source === 'singularity' || source === 'arc_jolt' || wepEl === 'arc') {
      f.shield = 0; shieldBroke = true; if (f.shieldMesh) f.shieldMesh.visible = false
      if (f.staggerImmuneT <= 0) {
        f.staggerT = 1.65; f.staggerImmuneT = 7.0; f.acs = 0
        f.staggerBank = (rnd() < 0.5 ? -1 : 1) * (isColossalFoe ? 0.34 : 0.52)
        f.staggerVel.copy(f.o.position).sub(pos).normalize().multiplyScalar(isColossalFoe ? 9.5 : 17.5)
      }
      if (f.beam) f.beam.hide()
      f.bossLaserWarn = 0; f.bossLaserT = 0; f.missileLock = 0
      hitstop = max(hitstop, 0.045)
      styleScore = min(260, styleScore + 26)
      shockwave(f.o.position, '#4ef6ff', 118, 0.44); callout(f.o.position, '护盾已破，敌人失去平衡', '#ffcf33', 20)
      sfx.staggerBreak()
      reportContract('shield_break', 1)
      // Brand/Exotic shield-break triggers!
      if (stats.bulwark2) shield = min(Math.round(stats.maxShield * 1.25), shield + Math.round(stats.maxShield * 0.25))
      if (stats.arc3) { missileCool = max(0, missileCool - stats.missileCd * 0.32); if (overdriveTime <= 0) overdriveCharge = min(100, overdriveCharge + 12) }
      if (source === 'melee' && stats.exoticId === 'nameless_blade') { iaidoStacks = min(3, iaidoStacks + 1); iaidoDecayT = 10.0; en = min(stats.maxEn, en + 45) }
    } else {
      // Striker 3pc at >=15 stacks ignores 35% of enemy shield mitigation!
      actual *= (stats.striker3 && strikerStacks >= 15) ? 0.72 : 0.38
      burst(f.o.position, '#4ef6ff', 6, 'spark')
    }
  }
  // Exotic SOLARIS CROWN: every 6 gun hits detonates a 24m Solar Ignition Nova + refills 50% mag!
  if (stats.exoticId === 'solaris_crown' && isGunHit) {
    solarisHitCount++
    if (solarisHitCount >= 6) {
      solarisHitCount = 0
      mag = min(stats.magSize, mag + Math.ceil(stats.magSize * 0.5))
      triggerSolarIgnition(f.o.position.clone(), stats.weaponDmg * 2.8)
    }
  }
  // Exotic PALE GHOST: crit/stagger hit refunds 1 round & boosts next shot +40% (max 2 stacks)!
  if (stats.exoticId === 'pale_ghost' && isGunHit && (rolledCrit || f.staggerT > 0 || (f.dpsWindowT || 0) > 0)) {
    mag = min(stats.magSize, mag + 1)
    paleGhostBuff = min(2, paleGhostBuff + 1)
  }
  // Exotic VOID WEAVER / Void Weapon / Bulwark 3pc / Ronin 3pc elemental Void Weaken!
  if ((stats.exoticId === 'void_weaver' && (rolledCrit || shieldBroke) && rnd() < 0.35)
    || source === 'singularity'
    || (source === 'melee' && (stats.bulwark3 || stats.ronin3))) {
    applyVoidWeaken(f, 6.0, !!stats.ronin3)
  }
  // Striker 3pc Solar Ignition proc on crit at >= 15 stacks!
  if (stats.striker3 && strikerStacks >= 15 && rolledCrit && isGunHit && rnd() < 0.25) {
    triggerSolarIgnition(f.o.position.clone(), stats.weaponDmg * 1.9)
  }
  // Armored Core VI-style ACS Posture Overload build-up on Elites & Colossal Warships
  if (f.acsMax > 0 && f.staggerT <= 0 && f.staggerImmuneT <= 0 && !shieldBroke && f.hp > actual) {
    const acsMul = ((source === 'melee' || source === 'execute') ? 1.85 : source === 'gauss_cannon' ? 1.38 : source === 'missile' ? 1.15 : (source === 'railgun' || source === 'solaris' || source === 'singularity' || source === 'scatter') ? 1.25 : 0.85) * (stats.acsMul || 1.0) * (isWeakpoint ? 1.9 : 1.0)
    f.acs = min(f.acsMax, f.acs + actual * acsMul)
    f.acsDecayT = 1.65
    if (f.acs >= f.acsMax) {
      f.acs = 0; acsBroke = true
      f.staggerT = 1.95
      f.staggerImmuneT = 7.0
      f.staggerBank = (rnd() < 0.5 ? -1 : 1) * (isColossalFoe ? 0.36 : 0.56)
      f.staggerVel.copy(f.o.position).sub(pos).normalize().multiplyScalar(isColossalFoe ? 11.0 : 19.5)
      if (f.beam) f.beam.hide()
      f.bossLaserWarn = 0; f.bossLaserT = 0; f.missileLock = 0
      hitstop = max(hitstop, 0.052)
      shake = max(shake, 0.65)
      styleScore = min(260, styleScore + 30)
      if (overdriveTime <= 0) overdriveCharge = min(100, overdriveCharge + 14 * stats.overdriveGainMul)
      shockwave(f.o.position, '#ffcf33', 135, 0.48)
      vfx.triggerLight(f.o.position, 0xffcf33, 2.6)
      callout(f.o.position, '敌人已失衡，趁现在攻击', '#ffdf48', 22)
      sfx.staggerBreak()
    }
  }
  // Reactive Evasive Jink when Hunters or Crimson Aces take fire (tuned to readable dogfight arcs)
  if ((f.kind === 'hunter' || f.kind === 'interceptor') && f.jinkCool <= 0 && f.hp > actual) {
    f.jinkCool = f.kind === 'interceptor' ? 3.2 : 3.6
    f.flankSign = -f.flankSign
    const lat = V(0, 1, 0).cross(pos.clone().sub(f.o.position)).normalize()
    f.offset.addScaledVector(lat, f.flankSign * (f.kind === 'interceptor' ? 11.5 : 8.5))
    burst(f.o.position, f.kind === 'interceptor' ? '#ffcf33' : '#42f4ff', 6, 'spark')
  }
  // Physical melee knockback!
  if (source === 'melee' && f.kind !== 'turret' && f.kind !== 'boss' && f.kind !== 'dreadnought' && f.kind !== 'titan' && f.kind !== 'carrier') {
    const push = f.o.position.clone().sub(pos).normalize()
    f.offset.addScaledVector(push, 7.2)
  }
  sfx.hitEnemy(hitKind); f.hp -= actual; f.hitFlash = 0.14; burst(f.o.position, '#ffcb33', 8, 'spark'); flash = 0.13
  const isCritHit = rolledCrit || shieldBroke || acsBroke || f.staggerT > 0 || (f.dpsWindowT || 0) > 0 || source === 'melee' || source === 'railgun' || source === 'gauss_cannon' || source === 'solaris' || source === 'singularity' || overdriveTime > 0
  if (isWeakpoint && !f.weakBroken) {
    const wpWorld = f.weakpoint ? f.weakpoint.getWorldPosition(_wpTmp).clone() : f.o.position.clone()
    burst(wpWorld, '#fff09a', 10, 'spark')
    vfx.triggerLight(wpWorld, 0xffdf48, 2.2)
    f.weakHp = max(0, (f.weakHp || 0) - actual)
    if (f.weakHp <= 0) {
      f.weakBroken = true
      if (!state.career) state.career = {}
      state.career.coresShattered = (state.career.coresShattered || 0) + 1
      if (f.weakpoint) f.weakpoint.visible = false
      const bonusDmg = f.maxHp * 0.12
      f.hp -= bonusDmg
      if (f.shield > 0) { f.shield = 0; if (f.shieldMesh) f.shieldMesh.visible = false }
      f.staggerT = max(f.staggerT, 2.15)
      f.staggerImmuneT = 7.0
      f.staggerBank = (rnd() < 0.5 ? -1 : 1) * 0.38
      f.staggerVel.copy(f.o.position).sub(pos).normalize().multiplyScalar(11.5)
      if (f.beam) f.beam.hide()
      f.bossLaserWarn = 0; f.bossLaserT = 0; f.missileLock = 0
      hitstop = max(hitstop, 0.065)
      shake = max(shake, 0.85)
      spawnExplosion(wpWorld, 1.85)
      shockwave(wpWorld, '#ffdf48', 165, 0.52)
      shockwave(wpWorld, '#52ffff', 120, 0.42)
      sfx.staggerBreak()
      callout(wpWorld.clone().add(V(0, 3.6, 0)), '★ 反应堆已击破', '#ffdf48', 22)
    } else {
      callout(wpWorld.clone().add(V(0, 2.8, 0)), `★ 命中弱点，伤害 ×${critMul.toFixed(2)}`, '#ffdf48', 18)
    }
  }
  if (hitMark.t <= 0.12 || hitMark.kind !== 'kill') { hitMark.t = 0.22; hitMark.kind = (isCritHit || isWeakpoint) ? 'crit' : 'hit' }
  if (state.showDamageNums !== false && !shieldBroke && !acsBroke) {
    const num = Math.max(1, Math.round(actual * 18))
    const isCrit = isCritHit
    const jitter = V((rnd() - 0.5) * 2.2, 0.8 + rnd() * 1.4, (rnd() - 0.5) * 2.2)
    callout(f.o.position.clone().add(jitter), isCrit ? `${num}!` : `${num}`, isCrit ? '#ffdf48' : f.shield > 0 ? '#62f8ff' : '#fff4d4', isCrit ? 15 : 13)
  }
  if (overdriveTime <= 0) overdriveCharge = min(100, overdriveCharge + (source === 'melee' ? 3.5 : 1.1) * stats.overdriveGainMul)
  styleScore = min(260, styleScore + (source === 'melee' ? 4 : 1.5))

  // Destiny 2 Style Non-Mob-Spam Resonance Shield Phase on Sector Sub-Bosses & Final Raid Boss!
  if (f.subBossId && f.hp > 0 && !f.resPhase1Done && f.hp <= f.maxHp * 0.62) {
    f.resPhase1Done = true
    f.resImmune = true
    const orbCnt = (f.subBossDef?.chapter || 1) >= 4 ? 3 : 2
    spawnResonanceOrbs(f, 'foe', orbCnt, 20)
    shockwave(f.o.position, '#ffcf38', 155, 0.52); vfx.triggerLight(f.o.position, 0xffcf38, 2.8)
    sfx.subBossAlert()
    showBanner('首领开启护盾', `先打掉 ${orbCnt} 个金色护盾节点`, `护盾破裂后，对${f.subBossName || '首领'}的伤害变为 1.85 倍`, 3.6)
    sayRadio(`诺亚：「先打掉首领周围的 ${orbCnt} 个金色护盾节点。」`, false, 6.5)
  }
  if (f.kind === 'boss' && f.hp > 0) {
    const pct = f.hp / f.maxHp
    if (f.bossPhase === 1 && pct <= 0.65) {
      f.bossPhase = 2; hitstop = 0.045
      f.resImmune = true
      spawnResonanceOrbs(f, 'foe', 3, 24)
      // 12-Shot 3D Spiral Plasma Ring Barrage on Phase 2 Transition!
      for (let bi = 0; bi < 12; bi++) {
        const ba = (bi / 12) * pi * 2
        const toP = pos.clone().sub(f.o.position)
        const pitchY = T.MathUtils.clamp(toP.y / max(30, toP.length()), -0.45, 0.45)
        const bDir = V(cos(ba), pitchY + sin(ba * 2) * 0.14, sin(ba)).normalize()
        bullet(f.o.position, bDir, true, { speed: 44, shooter: f })
      }
      shockwave(f.o.position, '#ff2d55', 165, 0.55); vfx.triggerLight(f.o.position, 0xff2d55, 2.8)
      showBanner('第二阶段', `${f.subBossName || '大坝守卫'}开启护盾`, '打掉 3 个金色护盾节点，接下来 6.2 秒伤害翻倍', 3.8)
      sfx.bossLaser()
      sayRadio('陆烬：「躲开旋转的炮火，打掉那三个金色护盾节点！」', false, 7.5)
    } else if (f.bossPhase === 2 && pct <= 0.30) {
      f.bossPhase = 3; hitstop = 0.045
      f.resImmune = true
      spawnResonanceOrbs(f, 'foe', 3, 22)
      // 16-Shot Dual-Elevation Spiral Plasma Ring Barrage on Phase 3 Transition!
      for (let bi = 0; bi < 16; bi++) {
        const ba = (bi / 16) * pi * 2
        const toP = pos.clone().sub(f.o.position)
        const pitchY = T.MathUtils.clamp(toP.y / max(30, toP.length()), -0.45, 0.45)
        const bDir = V(cos(ba), pitchY + (bi % 2 === 0 ? 0.18 : -0.14), sin(ba)).normalize()
        bullet(f.o.position, bDir, true, { speed: 48, shooter: f })
      }
      shockwave(f.o.position, '#ff942e', 180, 0.58); vfx.triggerLight(f.o.position, 0xff942e, 3.0)
      showBanner('最后阶段', '打掉最后 3 个护盾节点', `破盾后伤害翻倍，集中火力攻击${f.subBossName || '大坝守卫'}`, 3.6)
      sfx.bossLaser()
    }
  }

  if (f.hp <= 0) {
    if (source === 'melee') hitstop = max(hitstop, 0.036)
    if (f.kind === 'turret') {
      finalizeKill(f, source)
    } else if (f.kind === 'boss' || f.kind === 'dreadnought' || f.kind === 'titan' || f.kind === 'carrier' || f.kind === 'cruiser') {
      // Colossal Warship Catastrophic Death Roll (2.1-2.6s listing hull + sequential deck explosions before final detonation!)
      f.dying = f.kind === 'boss' ? 2.6 : 2.1
      f.colossalDying = true
      f.chainBoomT = 0.04
      f.deathSource = source
      if (f.beam) f.beam.hide()
      f.bossLaserWarn = 0; f.bossLaserT = 0; f.missileLock = 0
      hitstop = max(hitstop, 0.055)
      shake = max(shake, 0.72)
      f.deathVel.set((rnd() - 0.5) * 5, -4.5, (rnd() - 0.5) * 5)
      f.deathSpin.set((rnd() - 0.5) * 0.34, (rnd() - 0.5) * 0.22, (rnd() < 0.5 ? -1 : 1) * 0.65)
      callout(f.o.position, f.kind === 'boss' ? '核心即将爆炸' : '战舰即将爆炸', '#ff6a28', 22)
      sfx.explode(1.15, 'normal', spatialPan(f.o.position))
      vfx.spawnDebrisBurst(f.o.position, 14, 1.4)
    } else {
      f.dying = 0.38
      f.colossalDying = false
      f.deathSource = source
      if (f.beam) f.beam.hide()
      const away = f.o.position.clone().sub(pos).normalize()
      f.deathVel.copy(away).multiplyScalar(18).add(V(0, -10, 0))
      f.deathSpin.set((rnd() - 0.5) * 14, (rnd() - 0.5) * 14, (rnd() - 0.5) * 18)
      vfx.spawnDebrisBurst(f.o.position, 8, 0.8)
    }
  }
}

function resetRelays() {
  hackingRelay = null
  hackTickAccum = 0
  hackBeam.hide()
  for (const r of relays) {
    clearOwnerOrbs(r)
    r.cleared = state.relaysCleared.includes(r.id)
    r.locked = r.lockdownDone = false
    r.hackProg = r.hitFlash = 0
    r.hp = r.cleared ? 0 : r.maxHp
    r.beam.material = r.cleared ? cyanBeamMat : redBeamMat
  }
  missionPhase = currentPhase()
}

function purifyRelay(r, hacked = false) {
  if (r.cleared) return
  r.cleared = true; r.locked = false; r.hp = 0; r.beam.material = cyanBeamMat
  clearOwnerOrbs(r)
  if (hackingRelay === r) { hackingRelay = null; hackBeam.hide() }
  if (!state.relaysCleared.includes(r.id)) state.relaysCleared.push(r.id)
  if (!state.discovered.includes(r.region)) state.discovered.push(r.region)
  saveProgress(state)
  sfx.relayClear()
  spawnExplosion(r.o.position, 2.05)
  shockwave(r.o.position, '#42f4ff', 175, 0.58)
  if (hacked) {
    overdriveCharge = 100
    for (const f of foes) {
      if (f.o.visible && f.dying <= 0 && f.o.position.distanceTo(r.o.position) < 85) {
        if (f.shield > 0) { f.shield = 0; if (f.shieldMesh) f.shieldMesh.visible = false }
        f.staggerT = 3.2
      }
    }
    callout(r.o.position.clone().add(V(0, 6, 0)), '中继塔已关闭，附近敌人的护盾已消失', '#52ffff', 22)
  }
  triggerKillCam(`${r.name}已关闭`)
  awardLoot(r.o.position, hacked ? 210 : 105, hacked ? 3 : 2, `关闭${r.name}`, hacked ? 180 : 120)

  const sbMatch = SUB_BOSS_SITES.find(sb => sb.needRelay === r.id)
  const innerLeft = innerRemaining()
  const totalLeft = relays.filter(v => !v.cleared).length
  const chRelay = CHAPTERS.find(c => c.relay === r.id)
  if (chRelay?.commsRelay?.length) queueStoryComms(chRelay.commsRelay, chRelay.id)
  if (r.act !== 2 && innerLeft === 0) missionPhase = 2
  if (sbMatch && !(state.subBossesCleared || []).includes(sbMatch.id)) {
    spawnSubBoss(sbMatch)
  } else if (r.act !== 2 && innerLeft === 0) {
    // Dramatic 3.5s Shield Collapse Cinematic Set-Piece framing the Northern Dam & Awakening Boss!
    triggerCineFocus(boss.o.position, 3.5, '北部大坝的护盾已消失')
    showBossIntro('北部大坝', '大坝守卫', '避开激光，瞄准反应堆', 3.4)
    sayRadio('林岚舰长：「四座塔都关了。向北飞，去击败大坝守卫！」', 'vo_relay_3', 10)
  } else {
    showBanner('任务进展', `${r.name}已关闭`, `全图还有 ${totalLeft} 座中继塔`, 3.2)
    if (!chRelay?.commsRelay?.length) {
      sayRadio(innerLeft === 3 ? '林岚舰长：「第一座塔关掉了，大坝的护盾正在减弱。还有三座，继续！」' : '林岚舰长：「又关掉一座塔。跟着罗盘上的标记去下一处吧。」', innerLeft === 3 ? 'vo_relay_1' : 'vo_relay_2', 10)
    }
  }

  // Trigger Live Mid-Mission Bridge Tactical Decisions at Campaign Beats!
  if (innerLeft === 3 && r.act !== 2) {
    showTacticalChoice({
      id: 'tc_beat_1',
      title: '你需要哪种支援？',
      desc: '第一座中继塔已关闭。苍穹号可以送来补给，也可以马上修好你的机甲。',
      a: {
        label: '呼叫空投，领取 260 合金和 3 晶核',
        run: () => {
          const dropP = pos.clone().addScaledVector(forward(), 65); dropP.y = max(14, sampleFloor(dropP.x, dropP.z) + 5.5)
          if (activeEvent?.beacon) activeEvent.beacon.dispose()
          activeEvent = { name: '母舰空投', region: currentRegion.id, x: dropP.x, y: dropP.y, z: dropP.z, kind: 'supply', squad: [], beacon: vfx.createSupplyBeacon(dropP), ttl: 80 }
          sfx.supplyDrop()
          toast('补给在前方 65 米处', 2.6)
        },
      },
      b: {
        label: '修复机甲，充满超载，重置技能冷却',
        run: () => {
          overdriveCharge = 100; missileCool = 0; wingCool = 0; orbitalCool = 0; shield = stats.maxShield; hp = stats.maxHp
          shockwave(pos, '#52ffff', 130, 0.45)
          toast('已修复机甲。按 [V] 开启超载，[X] 呼叫炮击', 2.8)
        },
      },
    })
  } else if (innerLeft === 2 && r.act !== 2) {
    // Dramatic scripted weather shift to Crimson Sunset / Storm Front!
    if (state.weatherMode === 'auto' || state.weatherMode === 'dusk' || state.weatherMode === 'noon') {
      state.weatherMode = 'storm'; activeMoodId = 'storm'; saveProgress(state)
      sfx.thunder()
    }
    showTacticalChoice({
      id: 'tc_beat_2',
      title: '雷暴来了',
      desc: '雷暴干扰了敌人的防空系统。要让苍穹号帮你找敌人，还是直接开炮？',
      a: {
        label: '标出附近的目标，持续 40 秒',
        run: () => {
          scanMarkTime = 40; scanAnim = 1.4; scan.origin.value.copy(pos); scan.radius.value = 0; scan.alpha.value = 1
          sfx.scan(); toast('已标出附近的目标，持续 40 秒', 2.6)
        },
      },
      b: {
        label: '免费炮击最近的敌人一次',
        run: () => {
          const nearF = foes.filter(f => f.o.visible && f.dying <= 0).sort((a, b) => a.o.position.distanceTo(pos) - b.o.position.distanceTo(pos))[0]
          triggerOrbitalStrike(nearF ? nearF.o.position : pos.clone().addScaledVector(forward(), 85))
        },
      },
    })
  }
  checkAchievements()
}

function hitRelay(r, dmg) {
  if (r.cleared) return
  const actualDmg = r.locked ? dmg * 0.45 : dmg
  r.hp -= actualDmg; r.hitFlash = 0.15; flash = 0.12
  burst(r.o.position, r.locked ? '#ffcf33' : '#ff4a68', 10, 'spark'); sfx.hitEnemy(r.locked ? 'shield' : 'armor')
  // Phase 2 Interactive Relay Lockdown at <= 52% HP (NO mindless drone spam: deploys 2 Shield Nodes OR [F] SHD Hack!)
  if (!r.lockdownDone && r.hp > 0 && r.hp <= r.maxHp * 0.52) {
    r.lockdownDone = true; r.locked = true; r.beam.material = goldBeamMat
    shockwave(r.o.position, '#ffcf33', 120, 0.45)
    sfx.subBossAlert()
    spawnResonanceOrbs(r, 'relay', 2, 13)
    showBanner('中继塔开启护盾', `打掉${r.name}周围的两个金色护盾节点`, '也可以飞到 28 米内按 [F] 入侵中继塔，获得额外奖励', 3.6)
    sayRadio('诺亚：「打掉两个金色节点，或飞到 28 米内按 [F] 入侵。」', false, 6.8)
  }
  if (r.hp <= 0) purifyRelay(r, false)
}

function hitCrystal(c, dmg) {
  if (c.mined) return
  c.hp -= dmg; burst(c.o.position, '#62ffff', 10, 'spark'); sfx.crystalHit(false); flash = 0.1
  if (c.hp <= 0) {
    c.mined = true; c.o.visible = false
    if (!state.crystalsMined.includes(c.id)) state.crystalsMined.push(c.id)
    shockwave(c.o.position, '#52ffff', 95, 0.4)
    vfx.triggerLight(c.o.position, 0x52ffff, 1.6)
    sfx.crystalHit(true)
    awardLoot(c.o.position, 42, 1, '采集晶核', 40)
    reportContract('loot_node', 1)
  }
}

// Dynamic World Event Spawner (3 Distinct Event Types: Intercept / Orbital Supply Drop / Crystal Surge!)
function spawnWorldEvent() {
  const pool = [
    { name: '运输队经过旧船坞', region: 'shipyard', x: 230, y: 34, z: -120 },
    { name: '水晶矿坑遭到突袭', region: 'quarry', x: -230, y: 36, z: -140 },
    { name: '风车山上空出现敌机', region: 'skyline', x: 42, y: 122, z: -372 },
    { name: '海盗袭击红礁湾', region: 'reef', x: 265, y: 26, z: 152 },
    { name: '敌机靠近苍穹号', region: 'hub', x: 28, y: 58, z: 95 },
  ]
  const pick = pool[Math.floor(rnd() * pool.length)]
  const rollKind = rnd()
  const kind = rollKind < 0.28 ? 'supply' : rollKind < 0.52 ? 'surge' : rollKind < 0.78 ? 'convoy' : 'intercept'
  const squad = []
  let beacon = null

  if (kind === 'convoy') {
    squad.push(spawnFoe({ kind: 'bomber', region: pick.region, home: V(pick.x, pick.y + 12, pick.z), hpBase: 17, scale: 1.38, orbitR: 22, bob: 4, eventTag: true }))
    squad.push(spawnFoe({ kind: 'berserker', region: pick.region, home: V(pick.x - 18, pick.y + 4, pick.z + 12), hpBase: 12, scale: 1.28, orbitR: 18, bob: 4, eventTag: true }))
    for (const s of [-1, 1]) {
      squad.push(spawnFoe({ kind: 'interceptor', region: pick.region, home: V(pick.x + s * 22, pick.y + 10, pick.z - 12), hpBase: 7, scale: 1.18, orbitR: 26, bob: 5, eventTag: true }))
    }
    activeEvent = { ...pick, name: '晶核运输队', kind, squad, beacon: null, ttl: 100 }
    sfx.subBossAlert()
    showBanner('拦截运输队', `晶核运输队正在经过${REGIONS.find(r => r.id === pick.region)?.zh || '标记处'}`, '击毁布雷舰和三架护航机，获得 340 合金和 4 晶核', 3.6)
    sayRadio(`苍穹号：「${REGIONS.find(r => r.id === pick.region)?.zh || '标记处'}附近发现一支运送晶核的舰队。去拦住它们！」`, 'vo_event_start', 8.5)
  } else if (kind === 'supply') {
    const sy = max(12, sampleFloor(pick.x, pick.z) + 5.5)
    beacon = vfx.createSupplyBeacon(V(pick.x, sy, pick.z))
    for (let i = 0; i < 3; i++) {
      squad.push(spawnFoe({
        kind: i === 0 ? 'heavy' : 'hunter', region: pick.region,
        home: V(pick.x + (i - 1) * 18, sy + 14, pick.z + i * 10),
        hpBase: i === 0 ? 11 : 5, scale: i === 0 ? 1.35 : 1.05, orbitR: 16, bob: 4, eventTag: true,
      }))
    }
    activeEvent = { ...pick, y: sy, kind, squad, beacon, ttl: 95 }
    sfx.supplyDrop()
    showBanner('空投补给', `补给已送到${REGIONS.find(r => r.id === pick.region)?.zh || '标记处'}`, '飞向金色光柱，领取 260 合金和 3 晶核，充满超载', 3.4)
    sayRadio(`苍穹号：「补给在${REGIONS.find(r => r.id === pick.region)?.zh || '标记处'}的金色光柱下，小心周围的敌机。」`, 'vo_event_start', 8.5)
  } else if (kind === 'surge') {
    for (let i = 0; i < 4; i++) {
      squad.push(spawnFoe({
        kind: i === 0 ? 'heavy' : i === 1 ? 'sniper' : 'hunter', region: pick.region,
        home: V(pick.x + (i - 1.5) * 20, pick.y + 8, pick.z + (i % 2) * 16),
        hpBase: i === 0 ? 12 : i === 1 ? 8 : 5, scale: i === 0 ? 1.35 : 1.15, orbitR: 20, bob: 5, eventTag: true,
      }))
    }
    activeEvent = { ...pick, kind, squad, beacon: null, ttl: 75 }
    sfx.scan()
    showBanner('限时奖励', '击落敌机可获得双倍晶核', '最多持续 75 秒，部分敌人的经验奖励也会翻倍', 3.4)
    sayRadio('苍穹号：「现在击落敌机有额外奖励。最多 75 秒，抓紧了！」', 'vo_event_start', 8.5)
  } else {
    const withCarrier = rnd() < 0.48
    if (withCarrier) {
      squad.push(spawnFoe({
        kind: 'carrier', region: pick.region, home: V(pick.x, pick.y + 12, pick.z),
        hpBase: 26, scale: 1.75, orbitR: 22, bob: 4, eventTag: true, subBossName: '无人机母舰',
      }))
    }
    for (let i = 0; i < (withCarrier ? 2 : 3); i++) {
      squad.push(spawnFoe({
        kind: i === 0 ? 'heavy' : i === 1 ? 'sniper' : 'hunter', region: pick.region,
        home: V(pick.x + (i - 1) * 20, pick.y + (i % 2) * 8, pick.z + i * 12),
        hpBase: i === 0 ? 11 : i === 1 ? 7 : 5, scale: i === 0 ? 1.35 : i === 1 ? 1.25 : 1.05,
        orbitR: 18, bob: 5, eventTag: true,
      }))
    }
    activeEvent = { ...pick, kind, squad, beacon: null, ttl: 105 }
    sayRadio(`苍穹号：「${pick.name}，请马上前去拦截！${withCarrier ? '小心，敌人还带了无人机母舰。' : ''}」`, 'vo_event_start', 8.5)
  }
}

function spawnSlashWave(origin, dirVec, isOverdrive = false) {
  const m = add(scene, vfx.createSlashWaveMesh(isOverdrive))
  m.position.copy(origin)
  m.lookAt(origin.clone().add(dirVec))
  m.rotateZ((slashCombo - 1) * 0.42)
  slashWaves.push({
    o: m, v: dirVec.clone().multiplyScalar(135),
    dmg: stats.bladeDmg * (isOverdrive ? 1.35 : 1.05),
    life: 0.82, maxLife: 0.82, hitSet: new Set(),
  })
  sfx.slashWave()
  vfx.triggerLight(origin, isOverdrive ? 0xff46b4 : 0x3ef8ff, 1.8)
}

function updateSlashWaves() {
  for (let i = slashWaves.length - 1; i >= 0; i--) {
    const sw = slashWaves[i]
    sw.o.position.addScaledVector(sw.v, dt)
    sw.life -= dt
    const u = 1 - sw.life / sw.maxLife
    sw.o.scale.setScalar(1.0 + u * 1.35)
    const p = sw.o.position
    for (const f of foes) {
      if (!f.o.visible || f.dying > 0 || sw.hitSet.has(f)) continue
      if (f.o.position.distanceTo(p) < max(5.6, (f.hitBound || 5) * 0.85)) {
        sw.hitSet.add(f)
        vfx.spawnImpactFlare(f.o.position, 0x3ef8ff, 1.7)
        wound(f, sw.dmg, 'melee')
      }
    }
    for (const r of relays) if (!r.cleared && !sw.hitSet.has(r) && r.o.position.distanceTo(p) < 6.0) { sw.hitSet.add(r); hitRelay(r, sw.dmg) }
    for (const orb of [...resonanceOrbs]) if (orb.alive && !sw.hitSet.has(orb) && orb.o.position.distanceTo(p) < 6.0) { sw.hitSet.add(orb); hitResonanceOrb(orb, sw.dmg) }
    for (const tt of trainingTargets) if (tt.alive && !sw.hitSet.has(tt) && tt.o.position.distanceTo(p) < 6.0) { sw.hitSet.add(tt); hitTrainingTarget(tt, sw.dmg) }
    for (const c of crystals) if (!c.mined && !sw.hitSet.has(c) && c.o.position.distanceTo(p) < 5.0) { sw.hitSet.add(c); hitCrystal(c, sw.dmg) }
    for (const fc of fuelCores) if (fc.alive && fc.o.position.distanceTo(p) < 5.2) detonateFuelCore(fc)
    if (sw.life <= 0 || p.y <= 0.2) { scene.remove(sw.o); slashWaves.splice(i, 1) }
  }
}

const bladePath = []
let impactDelay = 0, nearCamera = false, shotKick = 0, showVolumes = false
function contact(impact) {
  if (impact.speed < 4 || impactDelay > 0) return
  impactDelay = 0.24
  const wet = impact.kind === 'water', force = min(1, impact.speed / 29)
  const lateral = impact.normal.dot(V(1, 0, 0).applyQuaternion(rig.quaternion))
  motion.recoil(force, lateral)
  if (wet) vfx.spawnWaterSplash(impact.point, Math.round(6 + force * 10), 0.7 + force * 0.7)
  else burst(impact.point, '#ffb54c', Math.round(5 + force * 10))
  sfx.impact(wet, force)
}

function swing(u) {
  const hilt = sword.localToWorld(V()), tip = sword.localToWorld(V(0, -2.24, 0))
  const axis = tip.clone().sub(hilt), len = axis.length()
  const reach = world.distance(hilt, axis.normalize(), len)
  sword.scale.y *= max(0.01, reach / len)
  tip.copy(hilt).addScaledVector(axis, reach)
  while (bladePath.length && t - bladePath[0].t > 0.13) bladePath.shift()
  const cutting = u >= 0.19 && u <= 0.78
  vfx.updateBladeRibbon(hilt, tip, !nearCamera && cutting, slashCombo === 2)
  if (u <= 0) { bladePath.length = 0; return }
  const last = bladePath.at(-1)
  if (cutting) {
    const a = last?.hilt ?? hilt, b = last?.tip ?? tip
    const count = max(1, Math.ceil(max(a.distanceTo(hilt), b.distanceTo(tip)) / 0.28))
    const p = V(), end = V()
    for (let j = 1; j <= count; j++) {
      p.lerpVectors(a, hilt, j / count); end.lerpVectors(b, tip, j / count)
      const slashDmg = stats.bladeDmg * (slashCombo === 2 ? 1.5 : 1)
      for (const f of foes) {
        const maxMeleeR = (slashCombo === 2 ? 16 : 14) + (f.hitBound || 4)
        if (!f.o.visible || f.dying > 0 || slashHitSet.has(f) || p.distanceToSquared(f.o.position) > maxMeleeR * maxMeleeR) continue
        const at = hitTime(p, end, f.hull, slashCombo === 2 ? 1.55 : 1.05, false)
        const closeSnap = pos.distanceTo(f.o.position) < (slashCombo === 2 ? 9.5 : 7.4) + (f.hitBound || 3) * 0.45 && f.o.position.clone().sub(pos).normalize().dot(forward()) > 0.25
        if (at === Infinity && !closeSnap) continue
        // Close-range aim assistance cannot reach through a wall or a ring rim.
        const impact = at === Infinity ? f.o.position : end.clone().lerpVectors(p, end, at)
        if (!blocked(p, impact) && (!closeSnap || !blocked(pos, f.o.position))) {
          slashHitSet.add(f)
          wound(f, slashDmg, 'melee')
        }
      }
      for (const r of relays) if (!r.cleared && p.distanceToSquared(r.o.position) < 34) { hitRelay(r, slashDmg); break }
      for (const orb of [...resonanceOrbs]) if (orb.alive && p.distanceToSquared(orb.o.position) < 32) { hitResonanceOrb(orb, slashDmg); break }
      for (const tt of trainingTargets) if (tt.alive && p.distanceToSquared(tt.o.position) < 32) { hitTrainingTarget(tt, slashDmg); break }
      for (const c of crystals) if (!c.mined && p.distanceToSquared(c.o.position) < 30) { hitCrystal(c, slashDmg); break }
      for (const pm of [...plasmaMines]) if (p.distanceToSquared(pm.o.position) < 32) { detonatePlasmaMine(pm, true); break }
    }
    // Blade Parry (enhanced by Aegis Reflector module -> 4x dmg & auto-homes back to shooter!)
    const mid = hilt.clone().lerp(tip, 0.5)
    for (const s of shots) {
      if (!s.bad || s.life <= 0) continue
      if (s.o.position.distanceToSquared(mid) < stats.parryRadiusSq) {
        const pPos = s.o.position.clone()
        scene.remove(s.o)
        s.o = add(scene, vfx.createProjectileMesh('pulse', false))
        s.o.position.copy(pPos)
        s.bad = false
        s.v.copy(forward()).multiplyScalar(185)
        s.dmg = stats.bladeDmg * 0.95 * stats.parryDmgMul
        s.life = 3.2
        if (stats.parryHoming && s.shooter?.o.visible) s.homingTarget = s.shooter
        s.o.lookAt(pPos.clone().add(s.v))
        en = min(stats.maxEn, en + 24); flash = 0.16; hitstop = max(hitstop, 0.032)
        state.totalParries = (state.totalParries || 0) + 1
        styleScore = min(260, styleScore + 28)
        if (overdriveTime <= 0) overdriveCharge = min(100, overdriveCharge + 14 * stats.overdriveGainMul)
        vfx.triggerLight(pPos, 0x52ffff, 1.8)
        shockwave(pPos, '#52ffff', 92, 0.34); callout(pPos, '成功弹开攻击 · 能量 +24', '#62ffff')
        sfx.parry()
        reportContract('dodge_parry', 1)
        checkAchievements()
      }
    }
    if (reach < len - 0.03) contact({ kind: 'solid', point: tip, normal: axis.clone().negate(), speed: 8 })
  }
  if (!last || t > last.t) bladePath.push({ hilt, tip, t })
}

function blocked(a, b) {
  const dir = b.clone().sub(a), len = dir.length()
  return len > 0.001 && world.distance(a, dir.normalize(), len) < len - 0.001
}

function projectiles() {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i], p = s.o.position, prev = p.clone()
    const spdNow = s.speed || s.v.length() || 180
    if (s.homingTarget?.o.visible && s.homingTarget.dying <= 0) {
      const rate = s.homing > 0 ? s.homing : 12
      const leadT = min(0.35, s.homingTarget.o.position.distanceTo(p) / max(80, spdNow))
      const leadPt = s.homingTarget.o.position.clone().addScaledVector(s.homingTarget.velocity || V(), leadT * 0.75)
      const want = leadPt.sub(p).normalize().multiplyScalar(spdNow)
      s.v.lerp(want, 1 - Math.exp(-rate * dt)).setLength(spdNow)
      s.o.lookAt(p.clone().add(s.v))
    }
    p.addScaledVector(s.v, dt); s.life -= dt
    const len = prev.distanceTo(p)
    if (len > 0) {
      const wall = world.distance(prev, s.v.clone().normalize(), len)
      let first = wall < len ? wall / len : Infinity, victim = null, victimKind = ''
      if (p.y <= 0 && prev.y > 0) first = min(first, prev.y / (prev.y - p.y))
      if (s.bad) {
        const at = hitTime(prev, p, body, s.bad === 'sniper' ? 0.50 : 0.36)
        if (at < first && roll <= 0) { first = at; victim = hero; victimKind = 'hero' }
        else if (!s.grazed && grazeCool <= 0 && active && !nearHub) {
          const gDist = new T.Line3(prev, p).closestPointToPoint(pos, true, V()).distanceTo(pos)
          if (gDist < 4.8 && gDist > 0.6) {
            s.grazed = true
            grazeCool = 0.24
            const grazeGain = Math.round((styleScore >= 140 ? 15 : 10) * (stats.grazeMul || 1))
            en = min(stats.maxEn, en + grazeGain)
            if (!state.career) state.career = {}
            state.career.grazes = (state.career.grazes || 0) + 1
            styleScore = min(260, styleScore + 6)
            if (overdriveTime <= 0) overdriveCharge = min(100, overdriveCharge + 4.5 * stats.overdriveGainMul)
            chroma.value = max(chroma.value, 0.28)
            burst(pos, '#52ffff', 5, 'spark')
            callout(pos.clone().add(V(0, 1.8, 0)), `擦身躲过 · 能量 +${grazeGain}`, '#52ffff', 14)
          }
        }
      } else {
        const hitR = s.hitR || 0.65
        const proxR = s.proxR || 0
        const seg = proxR > 0 ? new T.Line3(prev, p) : null
        for (const f of foes) {
          if (!f.o.visible || f.dying > 0 || (s.hitSet && s.hitSet.has(f))) continue
          const bR = len + max(12, (f.hitBound || 8) + 6) + proxR
          if (p.distanceToSquared(f.o.position) > bR * bR) continue
          const at = hitTime(prev, p, f.hull, hitR)
          if (at < first) { first = at; victim = f; victimKind = 'foe' }
          else if (proxR > 0 && seg) {
            const closest = seg.closestPointToPoint(f.o.position, true, V())
            if (closest.distanceTo(f.o.position) < proxR + (f.hitBound || 0) * 0.35) {
              const pFrac = prev.distanceTo(closest) / max(0.001, len)
              if (pFrac < first) { first = pFrac; victim = f; victimKind = 'foe' }
            }
          }
        }
        for (const r of relays) {
          if (r.cleared || p.distanceToSquared(r.o.position) > (len + 5 + proxR) ** 2) continue
          const d = new T.Line3(prev, p).closestPointToPoint(r.o.position, true, V()).distanceTo(r.o.position)
          if (d < 2.8 + proxR * 0.5) { first = min(first, 0.5); victim = r; victimKind = 'relay' }
        }
        for (const c of crystals) {
          if (c.mined || p.distanceToSquared(c.o.position) > (len + 4) ** 2) continue
          const d = new T.Line3(prev, p).closestPointToPoint(c.o.position, true, V()).distanceTo(c.o.position)
          if (d < 2.4) { first = min(first, 0.5); victim = c; victimKind = 'crystal' }
        }
        for (const fc of fuelCores) {
          if (!fc.alive || p.distanceToSquared(fc.o.position) > (len + 4.5) ** 2) continue
          const d = new T.Line3(prev, p).closestPointToPoint(fc.o.position, true, V()).distanceTo(fc.o.position)
          if (d < 2.6) { first = min(first, 0.5); victim = fc; victimKind = 'fuel' }
        }
        for (const pm of plasmaMines) {
          if (p.distanceToSquared(pm.o.position) > (len + 4.5) ** 2) continue
          const d = new T.Line3(prev, p).closestPointToPoint(pm.o.position, true, V()).distanceTo(pm.o.position)
          if (d < 2.5) { first = min(first, 0.5); victim = pm; victimKind = 'mine' }
        }
        for (const orb of resonanceOrbs) {
          if (!orb.alive || p.distanceToSquared(orb.o.position) > (len + 5.0) ** 2) continue
          const d = new T.Line3(prev, p).closestPointToPoint(orb.o.position, true, V()).distanceTo(orb.o.position)
          if (d < 3.2) { first = min(first, 0.45); victim = orb; victimKind = 'orb' }
        }
        for (const tt of trainingTargets) {
          if (!tt.alive || p.distanceToSquared(tt.o.position) > (len + 5.0) ** 2) continue
          const d = new T.Line3(prev, p).closestPointToPoint(tt.o.position, true, V()).distanceTo(tt.o.position)
          if (d < 3.4) { first = min(first, 0.45); victim = tt; victimKind = 'train' }
        }
      }
      if (first <= 1) {
        const hitPt = prev.clone().lerp(p, first)
        // Railgun pierces cleanly through enemies while still stopping on solid walls!
        if (s.pierce && victimKind === 'foe' && s.hitSet) {
          s.hitSet.add(victim)
          const hitWeak = !!(victim.weakpoint && !victim.weakBroken && hitPt.distanceTo(victim.weakpoint.getWorldPosition(_wpTmp)) <= victim.weakRadius)
          vfx.spawnImpactFlare(hitPt, hitWeak ? 0xffdf48 : 0xff48a0, hitWeak ? 2.6 : 2.1)
          wound(victim, s.dmg, s.weapon, hitWeak)
        } else {
          p.copy(hitPt); s.life = 0
          if (s.explosive && s.bad) {
            spawnExplosion(p, 1.1)
            shockwave(p, '#ff6830', 78, 0.34)
            sfx.explode(0.82, 'missile', spatialPan(p))
            applyBlastDamage(p, s.blastR || 12.5, (s.blastDmg || 135) * (1 + (state.threatLevel - 1) * 0.2), { hitPlayer: true })
          } else if (victimKind === 'hero') {
            const baseDmg = s.bad === 'sniper' ? 185 : 74
            applyPlayerDamage(baseDmg * (1 + (state.threatLevel - 1) * 0.2), p)
          } else if (victimKind === 'foe') {
            const hitWeak = !!(victim.weakpoint && !victim.weakBroken && p.distanceTo(victim.weakpoint.getWorldPosition(_wpTmp)) <= victim.weakRadius)
            vfx.spawnImpactFlare(p, hitWeak ? 0xffdf48 : s.weapon === 'gauss_cannon' ? 0xd874ff : s.weapon === 'railgun' ? 0xff48a0 : s.weapon === 'singularity' ? 0xc266ff : s.weapon === 'solaris' ? 0x62fff4 : 0xffcf48, hitWeak ? 2.5 : (s.weapon === 'gauss_cannon' || s.weapon === 'railgun' || s.weapon === 'solaris' || s.weapon === 'singularity' ? 2.1 : 1.15))
            wound(victim, s.dmg, s.weapon, hitWeak)
            if (s.weapon === 'solaris') triggerSolarisSplash(p, s.dmg, victim)
            else if (s.weapon === 'railgun') applyBlastDamage(p, 4.5, s.dmg * 0.32, { hitFoes: true, exclude: victim, source: 'railgun' })
            else if (s.weapon === 'singularity') triggerSingularityVortex(victim.o.position.clone(), s.dmg)
          } else if (victimKind === 'relay') {
            vfx.spawnImpactFlare(p, 0xff4868, 1.3); hitRelay(victim, s.dmg)
            if (s.weapon === 'solaris') triggerSolarisSplash(p, s.dmg, null)
            else if (s.weapon === 'singularity') triggerSingularityVortex(p, s.dmg)
          } else if (victimKind === 'crystal') {
            vfx.spawnImpactFlare(p, 0x52ffff, 1.25); hitCrystal(victim, s.dmg)
            if (s.weapon === 'solaris') triggerSolarisSplash(p, s.dmg, null)
            else if (s.weapon === 'singularity') triggerSingularityVortex(p, s.dmg)
          } else if (victimKind === 'fuel') {
            detonateFuelCore(victim)
          } else if (victimKind === 'mine') {
            detonatePlasmaMine(victim, true)
          } else if (victimKind === 'orb') {
            hitResonanceOrb(victim, s.dmg)
          } else if (victimKind === 'train') {
            hitTrainingTarget(victim, s.dmg)
          } else if (s.weapon === 'solaris' && !s.bad) {
            triggerSolarisSplash(p, s.dmg, null)
          } else if (s.weapon === 'singularity' && !s.bad) {
            triggerSingularityVortex(p, s.dmg)
          } else if (p.distanceToSquared(pos) < 14000) {
            if (p.y < 0.25) vfx.spawnWaterSplash(p, 4, 0.65)
            else { vfx.spawnImpactFlare(p, 0xffbc58, 0.9); burst(p, '#ffbc60', 4) }
          }
        }
      }
      // Proximity airburst fuse for enemy explosive flak shells!
      if (s.life > 0 && s.explosive && s.bad && p.distanceToSquared(pos) < 42) {
        s.life = 0
        spawnExplosion(p, 1.05)
        shockwave(p, '#ff6830', 78, 0.34)
        sfx.explode(0.78, 'missile', spatialPan(p))
        applyBlastDamage(p, s.blastR || 12.5, (s.blastDmg || 135) * (1 + (state.threatLevel - 1) * 0.2), { hitPlayer: true })
      }
    }
    if (s.life <= 0) { scene.remove(s.o); shots.splice(i, 1) }
  }
}

let currentRegion = REGIONS[1]
let currentFov = 61
let aimFactor = 0

function step() {
  if (recallTimer > 0) {
    recallTimer -= dt
    if (recallTimer <= 0) {
      snapToSpawn(sandbox.motherportPos.x, sandbox.motherportPos.y + 10, sandbox.motherportPos.z + 45, 0, -0.10)
      hp = stats.maxHp; shield = stats.maxShield; shieldWasZero = false; en = stats.maxEn; mag = stats.magSize; reserve = stats.reserveMax
      shockwave(pos, '#42f4ff', 130, 0.5); toast('已返回母舰，机甲修好了', 2.2)
    }
    draw(null); return
  }

  // Hitstop micro-freeze on impactful melee/parry/shield-break hits
  if (hitstop > 0) {
    hitstop = max(0, hitstop - dt)
    draw(null, false, foes.filter(f => f.o.visible))
    return
  }

  // Animate World Kinetic Landmarks (4 Giant Wind Turbines, Carrier Radar & Rotating Lighthouse Searchlights!)
  for (const tb of sandbox.turbines) tb.hub.rotation.z = t * tb.speed + tb.phase
  for (const rd of sandbox.radars) rd.o.rotation.y = t * rd.speed
  for (const sl of sandbox.searchlights) {
    sl.o.rotation.y = time.value * sl.speed + sl.phase
    const lowSun = 1 - T.MathUtils.clamp(atmosphere.uSunDir.value.y * 1.15, 0, 1)
    sl.mat.opacity = 0.15 + lowSun * 0.24 + atmosphere.uNight.value * 0.36
  }
  if (active && dt > 0) {
    state.playTimeSec = (state.playTimeSec || 0) + dt
    if (!state.career) state.career = {}
    state.career.distanceKm = (state.career.distanceKm || 0) + vel.length() * dt / 1000
    state.career.maxStyle = max(state.career.maxStyle || 0, Math.round(styleScore))
    if (styleScore >= 115 && !styleSReported) { styleSReported = true; reportContract('style_s', 1) }
    else if (styleScore < 40) styleSReported = false
  }
  // Independent Regenerating Cyan Energy Shield!
  if (shieldHitTimer > 0) { shieldHitTimer = max(0, shieldHitTimer - dt); shieldRegening = false }
  else if (shield < stats.maxShield && hp > 0) {
    shieldRegening = true
    shield = min(stats.maxShield, shield + stats.shieldRegenRate * dt)
    if (shieldWasZero && shield >= stats.maxShield * 0.28) { shieldWasZero = false; sfx.shieldRecharge() }
  } else {
    shieldRegening = false
  }

  // Decay commercial HUD feedback timers (Hit-Marker, Directional Damage Arcs, Kill-Feed)
  if (hitMark.t > 0) hitMark.t = max(0, hitMark.t - dt)
  for (let i = damageArcs.length - 1; i >= 0; i--) {
    damageArcs[i].alpha -= dt * 1.15
    if (damageArcs[i].alpha <= 0) damageArcs.splice(i, 1)
  }
  for (let i = killFeed.length - 1; i >= 0; i--) {
    killFeed[i].ttl -= dt
    if (killFeed[i].ttl <= 0) killFeed.splice(i, 1)
  }

  // Plug-and-Play Gamepad Controller Blending
  const key = k => +!!keys[k]
  const padMoveX = padState ? padState.moveX : 0
  const padDrive = padState ? -padState.moveY : 0
  const side = T.MathUtils.clamp((key('KeyD') - key('KeyA')) + padMoveX, -1, 1)
  const drive = T.MathUtils.clamp((key('KeyW') - key('KeyS')) + padDrive, -1, 1)
  const lift = T.MathUtils.clamp((key('Space') - max(key('KeyC'), key('ControlLeft'))) + (padState ? ((padState.ascend ? 1 : 0) - (padState.descend ? 1 : 0)) : 0), -1, 1)
  const padSens = (state.settings?.mouseSens || 1.0) * (1 - 0.35 * aimFactor)
  yaw += ((key('ArrowLeft') - key('ArrowRight')) * 1.7 - (padState ? padState.lookX * 2.6 * padSens : 0)) * dt
  pitch = T.MathUtils.clamp(pitch + ((key('ArrowUp') - key('ArrowDown')) - (padState ? padState.lookY * 2.1 * padSens : 0)) * dt, -1.13, 1.13)
  rig.rotation.set(pitch, yaw, 0, 'YXZ')

  // Overdrive & Style decay
  if (overdriveTime > 0) {
    overdriveTime = max(0, overdriveTime - dt)
    en = stats.maxEn
    if (mag <= 0) mag = stats.magSize
  }
  overdrive.value = overdriveTime > 0 ? min(1, overdriveTime * 1.5) : 0
  grazeCool = max(0, grazeCool - dt)
  const hpPct = stats.maxHp > 0 ? hp / stats.maxHp : 1
  const lowHpPulse = (active && hp > 0 && hpPct < 0.28) ? ((0.28 + 0.24 * abs(sin(t * 5.2))) * (1 - hpPct / 0.28)) : 0
  damageVignette.value = max(0, hit * 3.0, lowHpPulse)
  styleScore = max(0, styleScore - dt * (styleScore > 120 ? 7.5 : 4.2))
  if (stats.hpRegen > 0 && hp > 0 && hp < stats.maxHp) hp = min(stats.maxHp, hp + stats.hpRegen * dt)

  if (en < 1) exhausted = true; else if (en > stats.maxEn * 0.22) exhausted = false
  boost = ((!!keys.ShiftLeft || !!padState?.boost) && !exhausted) || overdriveTime > 0 || launchCineT > 0
  if (boost && !wasBoostActive && active && launchCineT <= 0) {
    markTutorial('boost')
    vfx.spawnSonicBoom(pos, forward(), overdriveTime > 0 ? 1.45 : 1.15)
    sfx.sonicBoom()
    chroma.value = max(chroma.value, 0.42)
  }
  wasBoostActive = boost
  const enDrainEff = stats.enDrain * (styleScore >= 195 ? 0.80 : 1.0)
  const enRegenEff = stats.enRegen * (styleScore >= 80 ? 1.15 : 1.0)
  if (overdriveTime <= 0) en = T.MathUtils.clamp(en + dt * (boost ? -enDrainEff : enRegenEff), 0, stats.maxEn)
  if (convoyRaidCd > 0) convoyRaidCd = max(0, convoyRaidCd - dt)
  for (const br of boostRings) {
    br.outer.rotation.z += dt * 1.65
    br.inner.rotation.z -= dt * 2.4
    if (br.cd > 0) { br.cd = max(0, br.cd - dt); continue }
    if (active && pos.distanceTo(br.pos) < 11.5) {
      br.cd = 8.0
      vel.addScaledVector(forward(), 38)
      en = min(stats.maxEn, en + 45)
      styleScore = min(260, styleScore + 12)
      vfx.spawnSonicBoom(br.pos, forward(), 1.55)
      vfx.triggerLight(br.pos, 0x3ef8ff, 3.2)
      shockwave(br.pos, '#3ef8ff', 135, 0.45)
      sfx.sonicBoom()
      chroma.value = max(chroma.value, 0.50)
      callout(br.pos.clone().add(V(0, 3.2, 0)), '穿过加速环 · 时速 +140 公里 · 能量 +45', '#3ef8ff', 19)
    }
  }
  if (boost && stats.empCapacitor) empCharge = min(1, empCharge + dt * 0.55)
  if (boost && pos.y < 6.5 && overdriveTime <= 0) overdriveCharge = min(100, overdriveCharge + dt * 2.8) // Reward low water skimming!

  // Update Interactive Volatile Fuel Cores & Live Proximity Plasma Mines!
  for (let i = plasmaMines.length - 1; i >= 0; i--) {
    const pm = plasmaMines[i]
    pm.age += dt; pm.life -= dt
    pm.o.position.y = pm.baseY + sin(time.value * 3.4 + i) * 0.45
    pm.o.rotation.y += dt * 2.2
    pm.ring.rotation.x += dt * 4.5
    const s = 0.85 + 0.35 * sin(time.value * 11 + i)
    pm.core.scale.setScalar(s)
    if (pm.life <= 0) { scene.remove(pm.o); plasmaMines.splice(i, 1); continue }
    if (active && pm.age > 0.65 && pm.o.position.distanceTo(pos) < 6.8) {
      detonatePlasmaMine(pm, false)
    }
  }
  for (const fc of fuelCores) {
    if (!fc.alive) {
      if ((fc.respawnT -= dt) <= 0) { fc.alive = true; fc.o.visible = true }
      continue
    }
    fc.o.position.y = fc.baseY + sin(time.value * 2.2 + fc.phase) * 0.55
    fc.o.rotation.y += dt * 0.85
    fc.halo.scale.setScalar(0.92 + 0.16 * sin(time.value * 5.2 + fc.phase))
  }

  // Hold-[E] Multi-Lock Missile Painting (narrow forward cone + 0.18s lock-on delay per target)
  if (eHold && active && missileCool <= 0) {
    eHoldTime += dt
    if (paintedTargets.length < stats.missileCount && eHoldTime >= (paintedTargets.length + 1) * 0.18) {
      const fwdL = forward()
      let bestCand = null, bestDot = 0.93
      for (const f of foes) {
        if (!f.o.visible || f.dying > 0) continue
        if (paintedTargets.some(pt => pt.ref === f)) continue
        const dv = f.o.position.clone().sub(pos), d = dv.length()
        if (d > 185) continue
        const dot = dv.normalize().dot(fwdL)
        if (dot > bestDot) { bestDot = dot; bestCand = { kind: 'foe', ref: f } }
      }
      for (const r of relays) {
        if (r.cleared || paintedTargets.some(pt => pt.ref === r)) continue
        const dv = r.o.position.clone().sub(pos), d = dv.length()
        if (d > 185) continue
        const dot = dv.normalize().dot(fwdL)
        if (dot > bestDot) { bestDot = dot; bestCand = { kind: 'relay', ref: r } }
      }
      if (bestCand) {
        paintedTargets.push(bestCand)
        sfx.lockBeep(paintedTargets.length - 1)
      }
    }
  }

  const dir = forward(), move = dir.clone().multiplyScalar(boost ? 1 : drive).addScaledVector(V(1, 0, 0).applyQuaternion(rig.quaternion), side)
  move.y += lift
  const targetSpd = (boost ? stats.boostSpeed : stats.cruiseSpeed) * (overdriveTime > 0 ? 1.16 : 1) * (roninStepT > 0 ? 1.18 : 1)
  if (launchCineT > 0) {
    // Gentle, scenic Motherport Carrier deck lift-off into calm South Bay airspace (never dumps player into enemies!)
    vel.lerp(dir.clone().multiplyScalar(launchCineT < 1.15 ? 24 : 12), 1 - Math.exp(-6 * dt))
    if (!launchBoomFired && launchCineT <= 1.12) {
      launchBoomFired = true
      vfx.spawnSonicBoom(pos, dir, 1.35, 0x78f4ff)
      shake = max(shake, 0.25)
    }
  } else if (execAnimT > 0) {
    pos.lerp(execTo, 1 - Math.exp(-18 * dt))
    vel.copy(dir).multiplyScalar(32)
  } else if (lungeTime > 0) {
    lungeTime -= dt
    // Active Armored-Core Homing Boost-Slash: tracks moving enemy in real time and locks onto sweet-spot!
    if (lungeTarget?.o.visible && lungeTarget.dying <= 0) {
      const toT = lungeTarget.o.position.clone().sub(pos)
      const distT = toT.length()
      if (distT > 5.0) {
        lungeDir.copy(toT).normalize()
        const chaseSpd = min(145, max(88, distT * 5.2))
        vel.lerp(lungeDir.clone().multiplyScalar(chaseSpd).addScaledVector(lungeTarget.velocity || V(), 0.7), 1 - Math.exp(-22 * dt))
      } else {
        // Match target speed right inside melee strike range so slash cleanly cleaves without overshooting!
        vel.lerp((lungeTarget.velocity || V()).clone().multiplyScalar(0.85), 1 - Math.exp(-18 * dt))
        lungeTime = min(lungeTime, 0.06)
      }
    } else {
      vel.lerp(lungeDir.clone().multiplyScalar(98), 1 - Math.exp(-16 * dt))
    }
  } else {
    vel.lerp(move.normalize().multiplyScalar(targetSpd), 1 - Math.exp(-6 * dt))
  }

  // Smooth Right-Click Aim Down Sights (ADS) in gun mode
  const aiming = !!(active && launchCineT <= 0 && combatMode === 'gun' && slash <= 0 && (keys[2] || padState?.ads))
  if (aiming !== wasAiming) { sfx.adsClick(aiming); wasAiming = aiming }
  aimFactor += ((aiming ? 1 : 0) - aimFactor) * (1 - Math.exp(-13 * dt))
  // Smooth Dynamic Camera FOV (52° OTS ADS -> 61° cruise -> 70° boost -> 74° Overdrive + velocity surge)
  const spdBonusFov = min(5.5, max(0, (vel.length() * 3.6 - 140) * 0.032))
  const baseFov = (overdriveTime > 0 ? 74 : boost ? 70 : 61) + spdBonusFov
  const adsFov = boost ? 58 : 52
  const wantFov = baseFov + (adsFov - baseFov) * aimFactor
  if (abs(currentFov - wantFov) > 0.04) {
    currentFov += (wantFov - currentFov) * (1 - Math.exp(-10 * dt))
    cam.fov = currentFov
    cam.updateProjectionMatrix()
  }

  const last = pos.clone()
  roll = max(0, roll - dt); slash = max(0, slash - dt); comboWindow = max(0, comboWindow - dt); missileCool = max(0, missileCool - dt)
  wingCool = max(0, wingCool - dt); wingFireCool = max(0, wingFireCool - dt); orbitalCool = max(0, orbitalCool - dt)
  fire -= dt; hit -= dt; flash -= dt; impactDelay -= dt; shotKick -= dt
  scanCool = max(0, scanCool - dt); scanMarkTime = max(0, scanMarkTime - dt); radioTimer = max(0, radioTimer - dt)
  // Pump multi-character sequential Story Comms queue cleanly!
  if (!activeTrial && !activeArena && launchEl.hidden && !victoryOpen && !hangar.isOpen() && radioTimer <= 0 && storyCommQueue.length > 0) {
    const nextMsg = storyCommQueue.shift()
    sayRadio(nextMsg.text, false, nextMsg.dur || 7.0)
    if (nextMsg.knock) sfx.hatchSignal()
  }
  // Tick Division 2 / Destiny 2 Buildcraft Runtime Timers & Orbiting Resonance Orbs!
  if (strikerDecayT > 0) { strikerDecayT -= dt; if (strikerDecayT <= 0) { strikerStacks = max(0, strikerStacks - 2); if (strikerStacks > 0) strikerDecayT = 0.7 } }
  if (roninStepT > 0) roninStepT = max(0, roninStepT - dt)
  if (iaidoDecayT > 0) { iaidoDecayT -= dt; if (iaidoDecayT <= 0) iaidoStacks = 0 }
  if (aegisHeartCd > 0) aegisHeartCd = max(0, aegisHeartCd - dt)
  if (overdriveTime > 0 && stats.arc3) {
    arcPulseTickT -= dt
    if (arcPulseTickT <= 0) {
      arcPulseTickT = 1.45
      triggerArcJolt(pos, stats.weaponDmg * 1.45, null)
    }
  }
  for (const f of foes) {
    if (f.dpsWindowT > 0) f.dpsWindowT = max(0, f.dpsWindowT - dt)
    if (f.voidWeakenT > 0) f.voidWeakenT = max(0, f.voidWeakenT - dt)
  }
  updateResonanceOrbs()
  // Animate safe South Bay training targets + trigger paced 5-stage spoken voice onboarding!
  for (const tt of trainingTargets) {
    if (!tt.alive) continue
    tt.o.rotation.y = t * 1.6
    tt.ring.rotation.x = t * 2.2
    tt.o.position.y = tt.y + sin(t * 2.0 + tt.x) * 0.9
  }
  if (active && launchCineT <= 0 && !activeTrial && !activeArena && abs(pos.x) < 48 && pos.z > -280) {
    if (pos.z < 142 && pos.z > 20 && !firedComms.has('guide_arch1')) {
      dispatchOnce('guide_arch1', '诺亚：「左键射击。想试试光刃，就按 2，靠近靶机按左键。」', null, 9.5, 'noah')
    }
    if (pos.z < 72 && pos.z > 18 && !firedComms.has('guide_target')) {
      dispatchOnce('guide_target', '影隼：「按住 E 锁定，松开发射。Q 闪避，Tab 扫描，G 开机库。」', null, 8.5)
    }
    if (pos.z < 22 && pos.z > -180 && !firedComms.has('guide_seagate') && state.relaysCleared.length === 0) {
      showBanner('第 1 章 · 求救信号', '进入断谷水坝', '先击落谷口的两架无人机，再飞向山脊上的中继塔', 3.4)
      dispatchOnce('guide_seagate', '诺亚：「谷口有两架无人机。先把它们打下来，再去找中继塔。」', null, 9.0, 'noah')
    }
    if (pos.z < -125 && !firedComms.has('guide_relay') && !state.relaysCleared.includes('relay_canyon')) {
      dispatchOnce('guide_relay', '林岚舰长：「前面是第一座中继塔。打到一半时，瞄准塔边的金色节点。」', null, 9.5, 'linlan')
    }
  }
  if (scanAnim > 0) {
    scanAnim = max(0, scanAnim - dt)
    const u = 1 - scanAnim / 1.4
    scan.radius.value = u * stats.scanRadius
    scan.alpha.value = sin(u * pi)
  } else scan.alpha.value = 0
  if ((combo -= dt) <= 0) heat = 0
  if (!mag && reserve && loading <= 0) startReload()
  if (loading > 0 && (loading -= dt) <= 0) { const n = min(reserve, stats.magSize - mag); mag += n; reserve -= n; loading = 0; activeReloadFail = false; sfx.reload() }

  // Region Discovery, Chapter Sub-Boss Check & Sector Radio Dispatch
  currentRegion = detectRegion(pos)
  if (!state.discovered.includes(currentRegion.id)) {
    state.discovered.push(currentRegion.id)
    addXP(45); saveProgress(state)
    if (!activeTrial) toast(`发现${currentRegion.zh} · 经验 +45`, 2.8)
    sfx.pickup()
    checkAchievements()
  }
  if (active && !activeTrial && currentRegion.id !== lastRegionId) {
    lastRegionId = currentRegion.id
    // If player already cleared this sector's relay earlier, ensure its Chapter Sub-Boss spawns on entry!
    const pendingSub = SUB_BOSS_SITES.find(sb => sb.region === currentRegion.id && state.relaysCleared.includes(sb.needRelay) && !(state.subBossesCleared || []).includes(sb.id))
    if (pendingSub) spawnSubBoss(pendingSub)
    const rem = innerRemaining()
    if (currentRegion.id === 'windfarm' && !state.trialBests?.trial_windfarm) dispatchOnce('sec_windfarm', currentRegion.radio, null, 7)
    else if (currentRegion.id === 'shipyard') dispatchOnce('sec_shipyard', '苍穹号：「先打掉给巡洋舰修理的支援机，再关掉旧船坞的中继塔。」', 'vo_shipyard', 9.5)
    else if (currentRegion.id === 'quarry') dispatchOnce('sec_quarry', '苍穹号：「水晶矿坑到了。先关中继塔，西北边的石拱门下有晶核。」', 'vo_quarry', 9.5)
    else if (currentRegion.id === 'skyline') dispatchOnce('sec_skyline', '苍穹号：「到风车山了。中继塔就在桥边，小心风车之间的狙击机。」', 'vo_skyline', 9.5)
    else if (currentRegion.id === 'reef') dispatchOnce('sec_reef', '苍穹号：「红礁湾的赛道穿过石拱门。拱门和沉船之间有黑匣子。」', null, 8.5)
    else if (currentRegion.id === 'highland') dispatchOnce('sec_highland', '苍穹号：「顺着两道瀑布就能飞到山顶的湖。小心遗迹上方的近战机。」', null, 8.5)
    else if (currentRegion.id === 'citadel') {
      if (rem > 0) dispatchOnce('sec_citadel_locked', `苍穹号：「快离开大坝！还有 ${rem} 座中继塔在给护盾供电。」`, 'vo_citadel_locked', 9)
      else dispatchOnce('sec_citadel_open', '苍穹号：「大坝的护盾已关闭。炮台和大坝守卫都瞄准你了，小心！」', 'vo_citadel_open', 7)
    }
  }
  nearHub = pos.distanceTo(sandbox.motherportPos) < 62
  if (nearHub) {
    hp = min(stats.maxHp, hp + dt * 280); shield = min(stats.maxShield, shield + dt * 360); shieldWasZero = false; en = min(stats.maxEn, en + dt * 50)
    if (reserve < stats.reserveMax) reserve = stats.reserveMax
  }

  // Grounded Thermal Updraft Wind Columns (lifts mech smoothly up to Windspire Ridge & Highland!)
  for (const u of sandbox.updrafts) {
    u.cool = max(0, u.cool - dt)
    const hDist = Math.hypot(pos.x - u.x, pos.z - u.z)
    if (hDist < u.r && pos.y >= u.minY && pos.y <= u.maxY) {
      vel.y = max(vel.y, u.boostY * 0.72)
      en = min(stats.maxEn, en + dt * 65)
      if (u.cool <= 0) {
        u.cool = 1.4
        vel.y = max(vel.y, u.boostY)
        shockwave(pos, '#52f8ff', 105, 0.42); callout(pos, '上升气流', '#62ffff')
        sfx.updraft()
      }
    }
  }

  // Custom GLSL Hexagonal Citadel Shield Dome (powered by the 4 Act I Inner Basin Relays!)
  const relaysLeft = innerRemaining()
  sandbox.citadelDome.visible = relaysLeft > 0
  if (sandbox.citadelDome.visible) {
    sandbox.citadelDome.material.uniforms.uPower.value = 0.45 + 0.55 * (relaysLeft / max(1, innerRelays.length))
  }

  // 8 Ancient Exploration Relic Vault Shrines (claim on fly-through for permanent passive stat buffs!)
  for (let i = 0; i < relicVaults.length; i++) {
    const rv = relicVaults[i]
    if (rv.found) continue
    rv.core.rotation.y = t * 1.9 + i
    rv.core.position.y = sin(t * 2.2 + i) * 0.65
    rv.ring.rotation.x = t * 1.4 + i
    rv.ring.rotation.y = t * 0.9
    if (pos.distanceTo(rv.o.position) < 11.5) {
      rv.found = true
      rv.o.visible = false
      if (!state.relicsFound) state.relicsFound = []
      if (!state.relicsFound.includes(rv.id)) state.relicsFound.push(rv.id)
      saveProgress(state)
      applyProgress()
      hp = stats.maxHp; shield = stats.maxShield; en = stats.maxEn
      sfx.fanfare()
      shockwave(rv.o.position, '#ffd24a', 175, 0.55)
      vfx.triggerLight(rv.o.position, 0xffd24a, 3.0)
      awardLoot(rv.o.position, rv.rewardAlloy, rv.rewardCores, `发现遗迹 · ${rv.zh}`, rv.xp, rv.region)
      showBanner(`已发现遗迹 ${state.relicsFound.length}/${RELIC_VAULTS.length}`, rv.zh, `${rv.label} · +${rv.rewardAlloy} 合金 +${rv.rewardCores} 晶核`, 4.0)
      reportContract('loot_node', 1)
      checkAchievements()
    }
  }

  // Physical 3D Magnet Salvage Drops (curves into player mech for tactile reward loop!)
  for (let i = lootDrops.length - 1; i >= 0; i--) {
    const ld = lootDrops[i]
    ld.age += dt; ld.life -= dt
    ld.o.rotation.y += dt * 4.2; ld.o.rotation.x += dt * 2.4
    const toMe = pos.clone().sub(ld.o.position)
    const dMe = toMe.length()
    if (dMe < stats.lootMagnetRange && ld.age > 0.16) {
      const pull = min(145, 55 + (1 - dMe / stats.lootMagnetRange) * 95)
      ld.v.lerp(toMe.normalize().multiplyScalar(pull), 1 - Math.exp(-12 * dt))
    } else {
      ld.v.multiplyScalar(Math.exp(-2.8 * dt))
      ld.v.y += sin(t * 4 + i) * 2.2 * dt
    }
    ld.o.position.addScaledVector(ld.v, dt)
    if (ld.o.position.y < 1.5) ld.o.position.y = 1.5
    if (dMe < 5.5) {
      if (ld.kind === 'alloy') {
        state.alloy += ld.val
        callout(pos.clone().add(V((rnd() - 0.5) * 4, 2.2, 0)), `+${ld.val}◆`, '#ffcf33', 13)
      } else if (ld.kind === 'core') {
        state.cores += ld.val
        sfx.pickup()
        callout(pos.clone().add(V(0, 2.8, 0)), `晶核 +${ld.val}`, '#52ffff', 17)
      } else if (ld.kind === 'heal') {
        hp = min(stats.maxHp, hp + ld.val)
        shield = min(stats.maxShield, shield + Math.round(ld.val * 0.45))
        callout(pos.clone().add(V(0, 2.4, 0)), `耐久 +${ld.val}`, '#52ff9a', 14)
      }
      saveProgress(state)
      scene.remove(ld.o); lootDrops.splice(i, 1)
    } else if (ld.life <= 0) {
      scene.remove(ld.o); lootDrops.splice(i, 1)
    }
  }

  // Active Endless Sky-Arena & 3-Stage Titan Gauntlet Boss-Rush lifecycle
  if (activeArena) {
    if (activeArena.intermission > 0) {
      activeArena.intermission -= dt
      if (activeArena.intermission <= 0) {
        activeArena.wave++
        if (activeArena.isGauntlet) spawnGauntletRound(activeArena.wave)
        else spawnArenaWave(activeArena.wave)
      }
    } else {
      const aliveA = activeArena.squad.filter(f => f.o.visible)
      if (aliveA.length === 0) {
        const wCleared = activeArena.wave
        clearArenaWave()
        if (activeArena.isGauntlet) {
          hp = stats.maxHp; shield = stats.maxShield; en = stats.maxEn; reserve = stats.reserveMax
          if (wCleared >= 3) {
            if (!state.career) state.career = {}
            state.career.gauntletClears = (state.career.gauntletClears || 0) + 1
            saveProgress(state)
            activeArena = null
            sfx.fanfare()
            awardLoot(pos.clone().addScaledVector(dir, 12), GAUNTLET_DEF.rewardAlloy, GAUNTLET_DEF.rewardCores, '完成首领连战', GAUNTLET_DEF.xp)
            showBanner('首领连战', '三轮挑战全部完成', `获得 ${GAUNTLET_DEF.rewardAlloy} 合金和 ${GAUNTLET_DEF.rewardCores} 晶核`, 4.2)
            checkAchievements()
          } else {
            sfx.fanfare()
            awardLoot(pos.clone().addScaledVector(dir, 12), 200 * wCleared, 2, `通过第 ${wCleared} 轮`, 180)
            showBanner('首领连战', `第 ${wCleared} 轮结束，机甲已修复`, `4 秒后开始第 ${wCleared + 1} 轮`, 3.4)
            activeArena.intermission = 4.0
          }
        } else {
          state.arenaBestWave = max(state.arenaBestWave || 0, wCleared)
          saveProgress(state)
          const wAlloy = 75 + wCleared * 30
          const wCores = wCleared % 5 === 0 ? 3 : wCleared % 2 === 0 ? 1 : 0
          const wXp = 60 + wCleared * 25
          hp = min(stats.maxHp, hp + Math.round(stats.maxHp * 0.4))
          en = stats.maxEn; reserve = stats.reserveMax
          sfx.fanfare()
          awardLoot(pos.clone().addScaledVector(dir, 12), wAlloy, wCores, `守住第 ${wCleared} 波`, wXp)
          showBanner('无尽守卫战', `守住第 ${wCleared} 波，恢复 40% 耐久`, `4.5 秒后迎战第 ${wCleared + 1} 波。最高纪录为 ${state.arenaBestWave} 波`, 3.4)
          activeArena.intermission = 4.5
          checkAchievements()
        }
      }
    }
  }

  // Active Bounty Contract lifecycle
  if (activeBounty) {
    const aliveB = activeBounty.squad.filter(f => f.o.visible)
    if (aliveB.length === 0) {
      const def = activeBounty.def
      if (!state.bountiesCleared) state.bountiesCleared = []
      if (!state.bountiesCleared.includes(def.id)) state.bountiesCleared.push(def.id)
      if (state.waypoint?.id === def.id) state.waypoint = null
      sfx.fanfare()
      awardLoot(pos.clone().addScaledVector(dir, 12), def.rewardAlloy, def.rewardCores, '悬赏完成', def.xp)
      showBanner('悬赏完成', def.name, `赏金已到账，获得 ${def.xp} 经验`, 3.5)
      sayRadio('苍穹号：「赏金到账了。要接下一单，去机库看看吧。」', 'vo_event_clear', 8)
      activeBounty = null
      checkAchievements()
    }
  }

  // Dynamic World Events lifecycle (unlocked AFTER Chapter 1 Relay so brand-new players aren't ambushed!)
  if (!activeEvent && !activeTrial && !activeArena && state.relaysCleared.length >= 1) {
    if ((nextEventTimer -= dt) <= 0) { spawnWorldEvent(); nextEventTimer = 135 + rnd() * 40 }
  } else if (activeEvent) {
    activeEvent.ttl -= dt
    if (activeEvent.beacon) {
      activeEvent.beacon.core.rotation.y = t * 2.4
      activeEvent.beacon.ring.rotation.z = t * 1.5
      if (pos.distanceTo(activeEvent.beacon.g.position) < 13.5) {
        activeEvent.beacon.dispose(); activeEvent.beacon = null
        overdriveCharge = 100; hp = stats.maxHp; shield = stats.maxShield; shieldWasZero = false; en = stats.maxEn
        sfx.fanfare()
        shockwave(pos, '#ffdf48', 150, 0.5)
        awardLoot(pos.clone().addScaledVector(dir, 10), 260, 3, '拿到空投补给', 200)
        showBanner('补给已领取', '机甲已修复，超载已充满', '获得 260 合金和 3 晶核', 3.4)
        reportContract('loot_node', 1)
        activeEvent = null
      }
    }
    if (activeEvent) {
      const alive = activeEvent.squad.filter(f => f.o.visible)
      if (activeEvent.kind !== 'supply' && alive.length === 0) {
        awardLoot(pos.clone().addScaledVector(dir, 12), activeEvent.kind === 'convoy' ? 340 : activeEvent.kind === 'surge' ? 180 : 140, activeEvent.kind === 'convoy' ? 4 : 2, activeEvent.kind === 'convoy' ? '已拦下晶核运输队' : activeEvent.kind === 'surge' ? '限时挑战完成' : '已拦下敌机', activeEvent.kind === 'convoy' ? 240 : 120)
        sayRadio('苍穹号：「附近安全了。奖励已经发放，继续原来的任务吧。」', 'vo_event_clear', 8)
        activeEvent = null
      } else if (activeEvent.ttl <= 0) {
        if (activeEvent.beacon) activeEvent.beacon.dispose()
        for (const f of alive) { if (f.beam) f.beam.dispose(); scene.remove(f.o); const idx = foes.indexOf(f); if (idx >= 0) foes.splice(idx, 1) }
        activeEvent = null
      }
    }
  }

  // Target Lock acquisition (enhanced by Deadeye Optics module, respects Aim Assist setting!)
  const muzzle = arsenal.getMuzzleWorld(V())
  const lockThreshold = state.settings?.aimAssist === false ? 0.985 : stats.lockDot
  let target = null, best = -Infinity
  for (const f of foes) {
    if (!f.o.visible || f.dying > 0) continue
    const delta = f.o.position.clone().sub(pos), d = delta.length(), a = delta.normalize().dot(dir)
    const priority = a - d * 0.0014
    if (a > lockThreshold && priority > best && d < 165 && !blocked(muzzle, f.o.position)) { target = f; best = priority }
  }

  const wantSlash = active && slash <= 0 && combatMode === 'blade' && (keys[0] || tapped.has(0) || padState?.fire)
  if (wantSlash) {
    markTutorial('blade')
    slashCombo = comboWindow > 0 ? (slashCombo + 1) % 3 : 0
    slashDur = SWING_DURS[slashCombo] * (overdriveTime > 0 ? 0.85 : 1)
    slash = slashDur; comboWindow = slashDur + 0.65
    if (stats.ronin2) roninStepT = 4.0
    bladePath.length = 0; slashHitSet.clear(); sfx.bladeSlash(slashCombo)
    // Generous Homing Boost-Lunge Target Lock (52m–98m front cone!)
    let meleeTgt = target
    if (!meleeTgt || meleeTgt.o.position.distanceTo(pos) > stats.lungeRange) {
      let bestM = -Infinity
      for (const f of foes) {
        if (!f.o.visible || f.dying > 0) continue
        const dv = f.o.position.clone().sub(pos), df = dv.length()
        if (df > stats.lungeRange || df < 2) continue
        const dot = dv.normalize().dot(dir)
        if (dot > 0.72 && dot - df * 0.002 > bestM && !blocked(pos, f.o.position)) { bestM = dot - df * 0.002; meleeTgt = f }
      }
    }
    const waveDir = meleeTgt ? meleeTgt.o.position.clone().sub(pos).normalize() : dir
    if (slashCombo >= 1 || stats.waveEverySlash || overdriveTime > 0) {
      spawnSlashWave(pos.clone().addScaledVector(waveDir, 2.5), waveDir, overdriveTime > 0 || slashCombo === 2)
    }
    if (slashCombo === 2) {
      shockwave(pos, '#52ffff', 100, 0.38); callout(pos.clone().addScaledVector(dir, 6), '光刃三连击', '#62ffff')
      if (stats.vortexCore) triggerSingularityVortex(pos.clone().addScaledVector(waveDir, 16), stats.bladeDmg * 0.35)
    }
    // Aero Capacitor Module EMP Discharge!
    if (stats.empCapacitor && empCharge >= 0.8) {
      empCharge = 0
      shockwave(pos, '#52ffff', 160, 0.45); vfx.triggerLight(pos, 0x52ffff, 2.4); sfx.shieldBreak()
      callout(pos.clone().addScaledVector(dir, 7), '释放电磁脉冲', '#62ffff')
      for (const f of foes) if (f.o.visible && f.dying <= 0 && f.o.position.distanceTo(pos) < 26) wound(f, stats.bladeDmg * 1.4, 'melee')
    }
    if (meleeTgt && meleeTgt.o.position.distanceTo(pos) < stats.lungeRange && meleeTgt.o.position.distanceTo(pos) > 4.2) {
      lungeTarget = meleeTgt
      lungeDir.subVectors(meleeTgt.o.position, pos).normalize()
      lungeTime = 0.38
    } else {
      lungeTarget = null
    }
  }

  const firing = !!(active && combatMode === 'gun' && slash <= 0 && (keys[0] || tapped.has(0) || padState?.fire) && mag && loading <= 0)
  tapped.clear()
  if (!firing) fire = max(0, fire)
  const shooting = firing && fire <= 0
  if (shooting) motion.shoot()
  const phase = motion.animate({ dt, t, yaw, vel, drive, side, lift, boost, roll, slash, slashCombo, slashDur, loading, reloadTime: stats.reloadTime, firing, aim: aimFactor, mode: combatMode, arsenal })
  arsenal.update(dt, loading, stats.reloadTime)
  rig.updateMatrixWorld(true)
  sample(body)
  contact(moveSuit(world, body, pos, vel, dt))
  if (activeTrial && active && hp > 0) updateTrial(last, dir)
  rig.updateMatrixWorld(true)
  vfx.updateContrails(hero, !nearCamera && (boost || roll > 0 || overdriveTime > 0), overdriveTime > 0)

  // AI Tactical Wingman 「影隼-02」 Formation Flight & Autonomous Fire Support!
  wingman.visible = state.wingmanEnabled !== false
  if (wingman.visible) {
    const wRight = V(1, 0, 0).applyQuaternion(rig.quaternion), wUp = V(0, 1, 0).applyQuaternion(rig.quaternion)
    const formTarget = pos.clone()
      .addScaledVector(wRight, -4.0)
      .addScaledVector(wUp, 1.7 + sin(time.value * 2.1) * 0.38)
      .addScaledVector(dir, 3.2)
    _wingPrev.copy(wingman.position)
    wingman.position.lerp(formTarget, dt > 0 ? (1 - Math.exp(-5.8 * dt)) : 0.25)
    resolveSolidPoint(world, _wingPrev, wingman.position, 2.35, terrainHeight)
    let wingTarget = null, bestW = 148
    if (active && !nearHub && !activeTrial) {
      for (const f of foes) {
        if (!f.o.visible || f.dying > 0) continue
        const df = f.o.position.distanceTo(wingman.position)
        if (df < bestW && !blocked(wingman.position, f.o.position)) { bestW = df; wingTarget = f }
      }
    }
    const lookPt = wingTarget ? wingTarget.o.position : pos.clone().addScaledVector(dir, 55)
    wingman.lookAt(lookPt)
    wingman.rotateZ(-side * 0.28 + sin(time.value * 1.9) * 0.08)
    const wPulse = (boost || overdriveTime > 0 ? 1.45 : 0.92) + 0.2 * sin(time.value * 42)
    for (const fl of wingThrusters) fl.scale.set(1, wPulse, 1)
    if (wingTarget && wingFireCool <= 0) {
      wingFireCool = stats.wingFireRate
      wingShotSide = -wingShotSide
      wingman.updateMatrixWorld(true)
      const wMuzzle = wingman.localToWorld(V(wingShotSide * 0.66, -0.18, 1.32))
      const wDir = wingTarget.o.position.clone().sub(wMuzzle).normalize()
      bullet(wMuzzle, wDir, false, { weapon: 'pulse', speed: 175, dmg: stats.wingDmg })
      vfx.spawnImpactFlare(wMuzzle, 0x42f0ff, 0.55)
    }
  }
  nearCamera = follow(cam, rig, dt, aimFactor) < 1.65
  if (launchCineT > 0) {
    // Sweeping AAA hero camera orbit from front-right back to behind the mech during catapult launch
    const u = 1 - launchCineT / 1.55
    const ease = 1 - Math.pow(1 - u, 3)
    const ang = (1 - ease) * 2.15
    const dist = 10.5 - ease * 2.8
    const rightV = V(1, 0, 0).applyQuaternion(rig.quaternion)
    const fwdV = forward()
    cam.position.copy(pos)
      .addScaledVector(fwdV, Math.cos(ang) * dist * -1)
      .addScaledVector(rightV, Math.sin(ang) * dist)
      .add(V(0, 2.2 + (1 - ease) * 1.4, 0))
    cam.lookAt(pos.clone().addScaledVector(fwdV, 6).add(V(0, 0.8, 0)))
    nearCamera = false
  }
  if (cineFocusT > 0) {
    // Dramatic Set-Piece Camera Swoop framing Sub-Bosses / Citadel Shield Collapse!
    const u = 1 - cineFocusT / max(0.1, cineFocusDur)
    const blend = sin(min(1, u) * pi)
    const lookNow = pos.clone().addScaledVector(forward(), 45).lerp(cineFocusPos, min(1, blend * 1.4))
    cam.lookAt(lookNow)
    nearCamera = false
  }
  if (shake > 0) {
    shake = max(0, shake - dt * 2.6)
    cam.position.x += (rnd() - 0.5) * shake * 0.85
    cam.position.y += (rnd() - 0.5) * shake * 0.85
  }
  sky.position.copy(cam.position)

  // Iconic Canyon Ring Passes
  gates.forEach((z, i) => {
    if (crossed.has(i) || last.z === pos.z) return
    const at = (z - last.z) / (pos.z - last.z)
    if (at < 0 || at > 1) return
    const cp = last.clone().lerp(pos, at)
    if (Math.hypot(cp.x - gateX[i], cp.y - gateY[i]) >= 13) return
    sfx.updraft()
    crossed.add(i); if (!state.ringsCleared.includes(i)) { state.ringsCleared.push(i); saveProgress(state) }
    en = stats.maxEn; hp = min(stats.maxHp, hp + 260); burst(cp, '#62ffff', 28)
    shockwave(cp, '#52f8ff', 120, 0.48); awardLoot(cp, 40, 0, '穿过圆环', 35)
  })

  // Supply Caches & Lore Progression
  for (const [i, o] of pickups.entries()) if (o.visible) {
    o.rotation.y = t * 2.6 + i * 0.7
    o.position.y = o.userData.baseY + 0.26 * sin(t * 2.4 + i * 1.3)
    if (new T.Line3(last, pos).closestPointToPoint(o.position, true, V()).distanceTo(o.position) < 5.8) {
      o.visible = false; pods++; hp = min(stats.maxHp, hp + 220); en = stats.maxEn; reserve = min(stats.reserveMax, reserve + Math.round(stats.magSize * 1.5))
      if (!state.cachesOpened.includes(o.userData.id)) state.cachesOpened.push(o.userData.id)
      burst(o.position, '#30deff', 22); shockwave(o.position, '#4ff4ff', 78, 0.36)
      vfx.triggerLight(o.position, 0x30deff, 1.5)
      sfx.pickup()
      awardLoot(o.position, 52, i % 4 === 0 ? 1 : 0, `已找到黑匣子 ${pods}/${pickups.length}`, 45)
      reportContract('loot_node', 1)
      checkAchievements()
      if (pods === 1) dispatchOnce('lore_1', '苍穹号：「黑匣子里有记录。五十年前，大坝的防御系统封锁了整片水域。」', 'vo_lore_1', 10.5)
      else if (pods === 4) dispatchOnce('lore_4', '苍穹号：「第四个黑匣子提到了封锁的原因。矿坑深处的水晶出了问题。」', 'vo_lore_4', 10.5)
      else if (pods === 8) dispatchOnce('lore_8', '苍穹号：「大坝守卫一直在重复执行旧命令。打掉它，这里才能恢复通航。」', 'vo_lore_8', 12)
    }
  }

  for (const r of relays) { r.o.rotation.y = t * (r.cleared ? 0.35 : r.locked ? 3.2 : 1.4); r.hitFlash = max(0, r.hitFlash - dt) }
  for (const c of crystals) if (!c.mined) c.o.rotation.y = t * 0.45

  // Active Interactive Electromagnetic Relay Hack Tether!
  if (hackingRelay) {
    if (hackingRelay.cleared || pos.distanceTo(hackingRelay.o.position) > 40) {
      if (!hackingRelay.cleared) toast('离塔超过 40 米，连接已断开', 2.0)
      hackingRelay = null; hackBeam.hide()
    } else {
      hackingRelay.hackProg = min(1, hackingRelay.hackProg + dt / 2.6)
      hackBeam.set(pos.clone().add(V(0, 0.8, 0)), hackingRelay.o.position, 1.0 + 0.3 * sin(t * 28), 0.92)
      if ((hackTickAccum -= dt) <= 0) { hackTickAccum = 0.28; sfx.hackTick(hackingRelay.hackProg) }
      if (hackingRelay.hackProg >= 1) purifyRelay(hackingRelay, true)
    }
  } else {
    hackBeam.hide()
  }

  // Update Enemies: Smart Tactical Dogfight AI, Lead Aiming, Stagger, Flanking & Boss Set-Pieces!
  let sniperWarning = false
  rwrLocking = 0
  for (const [i, f] of foes.entries()) {
    if (!f.o.visible) {
      if (f.respawn >= 0) {
        // Wait at zero until the player leaves. Negative timers are one-shot foes.
        f.respawn = max(0, f.respawn - dt)
        if (f.respawn === 0 && pos.distanceTo(f.home) > 160) respawnFoe(f)
      }
      continue
    }

    // Physical Burning Death-Spiral / Colossal Warship Catastrophic Sinking Sequence!
    if (f.dying > 0) {
      f.dying -= dt
      if (f.colossalDying) {
        f.deathVel.y -= 4.2 * dt
        f.o.position.addScaledVector(f.deathVel, dt)
        f.o.rotation.x += f.deathSpin.x * dt
        f.o.rotation.y += f.deathSpin.y * dt
        f.o.rotation.z += f.deathSpin.z * dt
        if ((f.chainBoomT -= dt) <= 0) {
          f.chainBoomT = 0.20 + rnd() * 0.14
          const spread = (f.hitBound || 14) * 0.48
          const bp = f.o.position.clone().add(V((rnd() - 0.5) * spread * 2, (rnd() - 0.5) * spread, (rnd() - 0.5) * spread * 2))
          spawnExplosion(bp, 1.15 + rnd() * 0.45)
          vfx.spawnDebrisBurst(bp, 6, 1.0)
          sfx.explode(0.76, 'normal', spatialPan(bp))
          if (pos.distanceTo(bp) < 160) shake = max(shake, 0.28)
        }
        if ((f.smokeCool -= dt) <= 0) {
          f.smokeCool = 0.05
          burst(f.o.position, '#1e2230', 2, 'smoke')
          burst(f.o.position, '#ff7224', 3, 'spark')
        }
        if (f.dying <= 0 || f.o.position.y <= max(2.0, terrainHeight(f.o.position.x, f.o.position.z) + 4.5)) {
          f.colossalDying = false
          finalizeKill(f, f.deathSource)
        }
      } else {
        f.deathVel.y -= 26 * dt
        _foePrev.copy(f.o.position)
        const stepV = _dieDir.copy(f.deathVel).multiplyScalar(dt)
        const stepLen = stepV.length()
        let hitSolid = false
        if (stepLen > 0.01) {
          const hitD = world.distance(_foePrev, _dieDir.normalize(), stepLen + 2.4)
          if (hitD < stepLen + 2.4) {
            f.o.position.addScaledVector(_dieDir, max(0, hitD - 1.2))
            hitSolid = true
          } else {
            f.o.position.addScaledVector(f.deathVel, dt)
          }
        }
        f.o.rotation.x += f.deathSpin.x * dt
        f.o.rotation.y += f.deathSpin.y * dt
        f.o.rotation.z += f.deathSpin.z * dt
        if ((f.smokeCool -= dt) <= 0) {
          f.smokeCool = 0.045
          burst(f.o.position, '#222638', 1, 'smoke')
          burst(f.o.position, '#ff8828', 2, 'spark')
        }
        if (hitSolid || f.dying <= 0 || f.o.position.y <= max(0.6, terrainHeight(f.o.position.x, f.o.position.z) + 1.8)) {
          finalizeKill(f, f.deathSource)
        }
      }
      continue
    }

    f.jinkCool = max(0, f.jinkCool - dt)
    f.blinkCool = max(0, f.blinkCool - dt)
    f.wallTurnCool = max(0, (f.wallTurnCool || 0) - dt)
    if (f.staggerImmuneT > 0 && f.staggerT <= 0) f.staggerImmuneT = max(0, f.staggerImmuneT - dt)
    if (f.acs > 0 && f.staggerT <= 0) {
      if ((f.acsDecayT -= dt) <= 0) f.acs = max(0, f.acs - f.acsMax * 0.32 * dt)
    }
    // Progressive battle-damage smoke, hull fires & colossal flyby proximity rumble
    const hpRatio = f.hp / max(1, f.maxHp)
    if (hpRatio < 0.62 && (f.kind === 'dreadnought' || f.kind === 'cruiser' || f.kind === 'boss' || f.kind === 'titan' || f.kind === 'carrier' || f.kind === 'vanguard' || f.kind === 'valkyrie_ace' || f.kind === 'gunship')) {
      if ((f.dmgSmokeT -= dt) <= 0) {
        f.dmgSmokeT = hpRatio < 0.32 ? 0.09 : 0.19
        const radOff = (f.hitBound || 6) * 0.35
        const dp = f.o.position.clone().add(V((rnd() - 0.5) * radOff, (rnd() - 0.5) * radOff * 0.6, (rnd() - 0.5) * radOff))
        burst(dp, '#242938', 1, 'smoke')
        burst(dp, hpRatio < 0.32 ? '#ff6824' : '#ffcf33', hpRatio < 0.32 ? 2 : 1, 'spark')
        if (hpRatio < 0.32 && rnd() < 0.25) burst(dp, '#42f4ff', 2, 'spark')
      }
    }
    if ((f.kind === 'dreadnought' || f.kind === 'cruiser' || f.kind === 'boss' || f.kind === 'titan' || f.kind === 'carrier') && active) {
      const flyDist = f.o.position.distanceTo(pos)
      const wakeR = max(24, (f.hitBound || 12) * 1.45)
      if (flyDist < wakeR && vel.length() > 26) {
        shake = max(shake, 0.14 * (1 - flyDist / wakeR))
      }
    }
    f.velocity.copy(f.o.position)
    _foePrev.copy(f.o.position)
    f.offset.multiplyScalar(Math.exp(-2.8 * dt))

    // Realistic Weighty Stagger Stall (heavy pitch-down + single-side listing + knockback drift + altitude sink + thruster reignition recovery!)
    if (f.staggerT > 0) {
      const prevStag = f.staggerT
      f.staggerT = max(0, f.staggerT - dt)
      f.charge.visible = false
      if (f.kind === 'vanguard') { f.vgMode = ''; f.swingT = 0; if (f.o.userData.rig) animateVanguard(f, t, dt) }
      if (f.beam) f.beam.hide()
      const isCol = f.kind === 'boss' || f.kind === 'dreadnought' || f.kind === 'cruiser' || f.kind === 'titan' || f.kind === 'carrier'
      if (f.kind !== 'turret') {
        if (f.staggerVel) {
          f.aiPos.addScaledVector(f.staggerVel, dt)
          f.staggerVel.multiplyScalar(Math.exp((isCol ? -2.2 : -3.4) * dt))
        }
        f.aiPos.y -= (isCol ? 2.1 : 4.4) * dt
        const minAlt = sampleFloor(f.aiPos.x, f.aiPos.z) + foeClearance(f.kind, f.o.scale.x) + (isCol ? 10 : 4)
        if (f.aiPos.y < minAlt) f.aiPos.y = minAlt
        f.o.position.copy(f.aiPos).add(f.offset)
        if (resolveSolidPoint(world, _foePrev, f.o.position, foeClearance(f.kind, f.o.scale.x), terrainHeight)) {
          f.aiPos.copy(f.o.position); f.offset.multiplyScalar(0.2)
          if (f.staggerVel) f.staggerVel.multiplyScalar(0.15)
        }
        const targetPitch = isCol ? 0.24 : 0.36
        const targetRoll = (f.staggerBank || 0.38) + sin(t * 4.2 + i) * 0.035
        const attLerp = 1 - Math.exp((isCol ? -3.4 : -5.8) * dt)
        f.o.rotation.x += (targetPitch - f.o.rotation.x) * attLerp
        f.o.rotation.z += (targetRoll - f.o.rotation.z) * attLerp
      }
      if ((f.smokeCool -= dt) <= 0) {
        f.smokeCool = isCol ? 0.09 : 0.12
        const radOff = (f.hitBound || 4) * 0.28
        const sp = f.o.position.clone().add(V((rnd() - 0.5) * radOff, (rnd() - 0.5) * radOff * 0.5, (rnd() - 0.5) * radOff))
        burst(sp, '#1f2533', 2, 'smoke')
        if (rnd() < 0.65) burst(sp, '#ff9824', 2, 'spark')
        if (rnd() < 0.45) burst(sp, '#42f4ff', 2, 'spark')
      }
      if (prevStag > 0 && f.staggerT <= 0) {
        // Blue thruster reignition burst on recovery!
        burst(f.o.position, '#52ffff', 10, 'spark')
        shockwave(f.o.position, '#52ffff', isCol ? 84 : 52, 0.28)
      }
      f.o.updateMatrixWorld(true); sample(f.hull)
      continue
    }

    const distHomeToPlayer = f.home.distanceTo(pos)
    const clearR = foeClearance(f.kind, f.o.scale.x)
    if (f.kind === 'turret') {
      f.o.position.copy(f.home)
      const dx = pos.x - f.o.position.x, dz = pos.z - f.o.position.z
      f.o.rotation.set(0, Math.atan2(dx, dz), 0)
    } else if (active && !nearHub && f.kind === 'interceptor' && distHomeToPlayer < 210) {
      // Crimson Ace Sweeping Figure-8 Dogfight Arc (agile yet trackable!)
      const ang = t * 1.12 * f.flankSign + f.phase
      const dx = pos.x + cos(ang) * 52, dz = pos.z + sin(ang) * 42
      const desired = V(
        dx,
        max(14, terrainHeight(dx, dz) + clearR + 7, pos.y + 8 + sin(ang * 1.6) * 11),
        dz
      )
      f.aiPos.lerp(desired, 1 - Math.exp(-2.4 * dt))
      f.o.position.copy(f.aiPos).add(f.offset)
      f.o.lookAt(pos); f.o.rotateZ(f.flankSign * 0.55)
    } else if (active && !nearHub && f.kind === 'berserker' && distHomeToPlayer < 175) {
      // Ronin Striker Melee Duelist AI: aggressive close orbit -> hyper-lunge slash!
      if (f.dashLungeT > 0) {
        f.dashLungeT -= dt
        f.aiPos.addScaledVector(f.dashDir, dt * 54)
        f.o.position.copy(f.aiPos).add(f.offset)
        f.o.lookAt(f.o.position.clone().add(f.dashDir))
        f.o.rotateZ(t * 14)
        const dP = f.o.position.distanceTo(pos)
        if (dP < 9.5) {
          // PLAYER COUNTERPLAY: Blade Slash OR Dodge Parries the Ronin Striker into Golden Stagger!
          if (slash > 0 || roll > 0) {
            f.dashLungeT = 0; f.staggerT = 3.6; f.cool = 2.6
            const away = f.o.position.clone().sub(pos).normalize()
            f.offset.addScaledVector(away, 26)
            en = min(stats.maxEn, en + 38); shield = min(stats.maxShield, shield + 220)
            hitstop = max(hitstop, 0.055); shake = max(shake, 0.65)
            styleScore = min(260, styleScore + 48)
            sfx.parry(); sfx.staggerBreak()
            shockwave(pos, '#52ffff', 135, 0.48)
            callout(f.o.position.clone().add(V(0, 3, 0)), '反击成功，敌人已失衡', '#ffcf33', 22)
            wound(f, stats.bladeDmg * 1.35, 'melee')
            if (stats.counterBlade) { wingCool = max(0, wingCool - 4); shield = min(stats.maxShield, shield + 180) }
            if (stats.vortexCore) triggerSingularityVortex(f.o.position, stats.bladeDmg * 0.35)
            state.totalParries = (state.totalParries || 0) + 1
            reportContract('dodge_parry', 1); checkAchievements()
          } else if (hit <= 0) {
            f.dashLungeT = 0
            applyPlayerDamage(195, f.o.position)
            callout(pos.clone().add(V(0, 2.5, 0)), '被近战机击中', '#ff2850', 18)
          }
        }
      } else {
        const ang = t * 1.02 * f.flankSign + f.phase
        const dx = pos.x + cos(ang) * 30, dz = pos.z + sin(ang) * 30
        const desired = V(dx, max(10, terrainHeight(dx, dz) + clearR + 5, pos.y + 4 + sin(t * 1.8) * 5), dz)
        f.aiPos.lerp(desired, 1 - Math.exp(-2.4 * dt))
        f.o.position.copy(f.aiPos).add(f.offset)
        f.o.lookAt(pos); f.o.rotateZ(f.flankSign * 0.38)
      }
    } else if (active && !nearHub && f.kind === 'vanguard' && distHomeToPlayer < 200) {
      // Crimson Vanguard duelist: circle-strafes, boost-hops sideways, then telegraphs
      // and lunges with a beam blade. A blade swing or a dodge parries the strike.
      f.vgT = f.vgT || 0; f.vgMode = f.vgMode || ''
      if (f.vgMode === 'lunge') {
        f.vgT -= dt
        f.aiPos.addScaledVector(f.dashDir, dt * 66)
        f.o.position.copy(f.aiPos).add(f.offset)
        f.o.lookAt(f.o.position.clone().add(f.dashDir))
        if ((f.vgTrail = (f.vgTrail || 0) - dt) <= 0) { f.vgTrail = 0.05; burst(f.o.position, '#ff3a54', 2, 'spark') }
        const dP = f.o.position.distanceTo(pos)
        if (dP < 16 + (f.hitBound || 5) * 0.2) {
          f.vgMode = 'recover'; f.vgT = 1.3; f.swingT = 0.36; f.vgMeleeCool = 5.5
          shockwave(f.o.position, '#ff3a54', 120, 0.42); burst(f.o.position, '#ff7a92', 8, 'spark'); sfx.bladeSlash(2)
          if (slash > 0 || roll > 0) {
            f.vgT = 2.6; f.staggerT = max(f.staggerT, 3.4)
            const away = f.o.position.clone().sub(pos).normalize()
            f.offset.addScaledVector(away, 30)
            en = min(stats.maxEn, en + 38); shield = min(stats.maxShield, shield + 220)
            hitstop = max(hitstop, 0.07); shake = max(shake, 0.7)
            styleScore = min(260, styleScore + 55)
            sfx.parry(); sfx.staggerBreak()
            shockwave(pos, '#52ffff', 135, 0.48)
            callout(f.o.position.clone().add(V(0, 4, 0)), '格挡成功，重甲机失衡', '#ffcf33', 22)
            wound(f, stats.bladeDmg * 1.5, 'melee')
            state.totalParries = (state.totalParries || 0) + 1
            reportContract('dodge_parry', 1); checkAchievements()
          } else if (hit <= 0) {
            applyPlayerDamage(260, f.o.position)
            callout(pos.clone().add(V(0, 2.5, 0)), '被重甲机斩中', '#ff2850', 18)
          }
        } else if (f.vgT <= 0) { f.vgMode = 'recover'; f.vgT = 1.2; f.vgMeleeCool = 4 }
      } else if (f.vgMode === 'warn') {
        f.vgT -= dt
        f.aiPos.addScaledVector(pos.clone().sub(f.aiPos).normalize(), -dt * 5)
        f.o.position.copy(f.aiPos).add(f.offset)
        f.o.lookAt(pos)
        if (f.vgT <= 0) {
          f.dashDir.copy(pos).sub(f.o.position).normalize()
          f.vgMode = 'lunge'; f.vgT = 0.75
          sfx.bladeSlash(2); shockwave(f.o.position, '#ff3a54', 90, 0.34)
        }
      } else {
        if (f.vgMode === 'recover' && (f.vgT -= dt) <= 0) f.vgMode = ''
        const rad = f.vgMode === 'recover' ? 62 : 46
        const ang = t * 0.5 * f.flankSign + f.phase
        const dx = pos.x + cos(ang) * rad, dz = pos.z + sin(ang) * rad
        const desired = V(dx, max(14, terrainHeight(dx, dz) + clearR + 6, pos.y + 6 + sin(t * 1.1 + f.phase) * 4), dz)
        f.aiPos.lerp(desired, 1 - Math.exp(-(f.vgMode === 'recover' ? 1.0 : 1.7) * dt))
        if ((f.vgHop = (f.vgHop ?? 2.4) - dt) <= 0) {
          f.vgHop = 2.6 + rnd() * 2.4
          const toP = pos.clone().sub(f.o.position).setY(0).normalize()
          const sideV = V(-toP.z, 0, toP.x).multiplyScalar(f.flankSign * 22)
          f.offset.add(sideV).add(V(0, 3 + rnd() * 4, 0))
          if (rnd() < 0.4) f.flankSign = -f.flankSign
          shockwave(f.o.position, '#ff7a4a', 70, 0.28); burst(f.o.position, '#ff9b35', 5, 'spark')
        }
        f.o.position.copy(f.aiPos).add(f.offset)
        f.o.lookAt(pos); f.o.rotateZ(f.flankSign * 0.14)
        f.o.rotateX(f.vgMode === 'recover' ? -0.05 : 0.10)
      }
    } else if (active && !nearHub && f.kind === 'bomber' && distHomeToPlayer < 190) {
      // Thunder Minelayer High-Altitude Orbital Bombing Run!
      const ang = t * 0.42 * f.flankSign + f.phase
      const dx = pos.x + cos(ang) * 60, dz = pos.z + sin(ang) * 60
      const desired = V(dx, max(28, terrainHeight(dx, dz) + clearR + 12, pos.y + 20), dz)
      f.aiPos.lerp(desired, 1 - Math.exp(-1.3 * dt))
      f.o.position.copy(f.aiPos).add(f.offset)
      f.o.lookAt(pos); f.o.rotateZ(f.flankSign * 0.16)
    } else if (active && !nearHub && f.kind === 'hunter' && distHomeToPlayer < 175) {
      // Tactical Flanking Dogfight AI: readable flanking arcs around player!
      const ang = t * 0.82 * f.flankSign + f.phase
      const dx = pos.x + cos(ang) * 40, dz = pos.z + sin(ang) * 40
      const desired = V(
        dx,
        max(10, terrainHeight(dx, dz) + clearR + 6, pos.y + 5 + sin(t * 1.4 + f.phase) * 7),
        dz
      )
      f.aiPos.lerp(desired, 1 - Math.exp(-2.1 * dt))
      f.o.position.copy(f.aiPos).add(f.offset)
      f.o.lookAt(pos); f.o.rotateZ(f.flankSign * 0.34)
    } else if (active && !nearHub && f.kind === 'heavy' && distHomeToPlayer < 165) {
      // Aggressive Shield-Advance AI: steadily pressures player toward 48m combat range!
      const toMe = pos.clone().sub(f.aiPos)
      const dNow = toMe.length()
      const desired = dNow > 52 ? f.aiPos.clone().addScaledVector(toMe.normalize(), 24) : pos.clone().add(V(cos(t * 0.65 + f.phase) * 46, 6, sin(t * 0.65 + f.phase) * 46))
      desired.y = max(12, terrainHeight(desired.x, desired.z) + clearR + 6, desired.y)
      f.aiPos.lerp(desired, 1 - Math.exp(-1.5 * dt))
      f.o.position.copy(f.aiPos).add(f.offset)
      f.o.lookAt(pos); f.o.rotateZ(0.14 * sin(t * 1.8 + i))
    } else if (active && !nearHub && f.kind === 'sniper' && f.o.position.distanceTo(pos) < 46 && f.jinkCool <= 0) {
      // Tactical Sniper Repulsor Back-Dash when player tries to rush it!
      f.jinkCool = 4.2
      const away = f.o.position.clone().sub(pos).normalize()
      away.y = max(0.24, away.y)
      f.offset.addScaledVector(away, 28)
      shockwave(f.o.position, '#ff52e8', 68, 0.32)
      const gx = f.home.x + sin(t * 0.38 + f.phase) * f.orbitR
      const gz = f.home.z + cos(t * 0.32 + f.phase) * (f.orbitR * 0.65)
      f.o.position.set(gx, max(f.home.y + sin(t * 1.35 + f.phase) * f.bob, terrainHeight(gx, gz) + clearR + 4), gz).add(f.offset)
      f.o.lookAt(pos)
    } else {
      const spd = f.kind === 'boss' ? (f.bossPhase === 3 ? 0.78 : 0.52) : f.kind === 'carrier' ? 0.30 : f.kind === 'titan' ? 0.44 : f.kind === 'heavy' ? 0.55 : f.kind === 'sniper' ? 0.38 : 0.78
      const gx = f.home.x + sin(t * spd + f.phase) * f.orbitR
      const gz = f.home.z + cos(t * spd * 0.85 + f.phase) * (f.orbitR * 0.65)
      const goalP = V(
        gx,
        max(f.home.y + sin(t * 1.35 + f.phase) * f.bob, terrainHeight(gx, gz) + clearR + 5),
        gz
      )
      f.aiPos.lerp(goalP, dt > 0 ? (1 - Math.exp(-3.0 * dt)) : 1)
      f.o.position.copy(f.aiPos).add(f.offset)
      f.o.lookAt(pos); f.o.rotateZ(0.16 * sin(t * 2 + i))
    }

    // Strict Anti-Clipping Mountain / Cliff / Structure Guard for ALL active/nearby flying enemies!
    if (f.kind !== 'turret') {
      if (distHomeToPlayer < 245 || f.offset.lengthSq() > 0.04) {
        const hitCliff = resolveSolidPoint(world, _foePrev, f.o.position, clearR, terrainHeight)
        if (hitCliff) {
          f.aiPos.copy(f.o.position)
          f.offset.multiplyScalar(0.25)
          if (f.dashLungeT > 0) f.dashLungeT = 0
          if (f.wallTurnCool <= 0) {
            f.flankSign = -f.flankSign
            f.wallTurnCool = 1.65
          }
        }
      } else {
        const minY = max(5.2, terrainHeight(f.o.position.x, f.o.position.z) + clearR)
        if (f.o.position.y < minY) f.o.position.y = minY
      }
    }
    if (dt > 0) f.velocity.sub(f.o.position).multiplyScalar(-1 / dt).clampLength(0, 72)
    else f.velocity.set(0, 0, 0)

    f.hitFlash = max(0, f.hitFlash - dt)
    if (f.shieldMesh && f.shieldMesh.visible) { f.shieldMesh.rotation.x = t * 1.8; f.shieldMesh.rotation.y = t * 1.1 }
    const pulse = 1 + 0.18 * sin(t * 36 + i * 2.1)
    for (const fl of f.thrusters) fl.scale.set(1, pulse, 1)
    if (f.kind === 'vanguard' && f.o.userData.rig) animateVanguard(f, t, dt)
    if (f.hp < f.maxHp && (f.smokeCool -= dt) <= 0) {
      f.smokeCool = 0.14; burst(f.o.position, '#252a3c', 1, 'smoke')
      if (rnd() < 0.45) burst(f.o.position, '#ff9b35', 1, 'spark')
    }
    f.o.updateMatrixWorld(true); sample(f.hull)
    if (f.kind !== 'turret' && f.o.position.distanceToSquared(pos) < 155) {
      const bump = bumpDrone(body, f)
      if (bump) {
        _foePrev.copy(f.o.position)
        f.offset.add(bump.move); f.o.position.add(bump.move)
        if (resolveSolidPoint(world, _foePrev, f.o.position, clearR, terrainHeight)) {
          f.aiPos.copy(f.o.position); f.offset.multiplyScalar(0.2)
        }
        f.o.updateMatrixWorld(true); sample(f.hull)
        contact({ kind: 'solid', normal: bump.n.negate(), point: bump.at, speed: vel.length() })
      }
    }

    const delta = f.o.position.clone().sub(pos), d = delta.length()
    // Tight encounter aggro bubbles (only engage the fireteam you intentionally approach!)
    const fireRange = (f.kind === 'boss' || f.kind === 'dreadnought') ? 195 : (f.kind === 'cruiser' || f.kind === 'titan' || f.kind === 'carrier') ? 168 : (f.kind === 'sniper' || f.kind === 'valkyrie_ace') ? 155 : (f.kind === 'gunship' || f.kind === 'vanguard' || f.kind === 'artillery_barge') ? 125 : f.kind === 'turret' ? 110 : f.kind === 'heavy' ? 105 : 92
    const canFire = active && !nearHub && d < fireRange && !blocked(f.o.position, pos)

    // --- SWARM DRONE CARRIER LOGIC ---
    if (f.kind === 'carrier') {
      if (canFire && (f.launchCool -= dt) <= 0 && f.spawnedDrones < 6) {
        f.launchCool = 6.2
        f.spawnedDrones++
        const sideSign = f.spawnedDrones % 2 ? 1 : -1
        const bayPos = f.o.localToWorld(V(sideSign * 3.15, -0.05, 2.9))
        spawnFoe({
          kind: 'hunter', region: f.region, home: bayPos.clone().add(V(sideSign * 8, 2, 10)),
          hpBase: 5, scale: 1.05, orbitR: 16, bob: 4, eventTag: true, arenaTag: f.arenaTag,
        })
        shockwave(bayPos, '#ff3a66', 65, 0.32)
        vfx.spawnImpactFlare(bayPos, 0xff3a66, 1.4)
        callout(bayPos, '敌方母舰放出了无人机', '#ff6884', 15)
      }
      if (canFire && (f.cool -= dt) < 0) {
        const aimDir = predictAim(f.o.position, 42, 0.58)
        for (const k of [-0.08, 0, 0.08]) bullet(f.o.position, aimDir.clone().applyAxisAngle(V(0, 1, 0), k).normalize(), true, { speed: 42, shooter: f })
        f.cool = 1.85
      }
      f.charge.visible = canFire && f.launchCool < 0.75
      continue
    }

    // --- TITAN SIEGE DREADNOUGHT SUB-BOSS LOGIC ---
    if (f.kind === 'titan') {
      if (f.bossLaserWarn > 0) {
        f.bossLaserWarn -= dt
        sniperWarning = true
        f.beam.set(f.o.position, f.bossSweepStart, 0.28, 0.55)
        f.charge.visible = true; f.charge.scale.setScalar(1.35 + (1 - f.bossLaserWarn) * 1.2)
        if (f.bossLaserWarn <= 0) {
          f.bossLaserT = 1.35
          sfx.bossLaser()
          vfx.triggerLight(f.o.position, 0x42e8ff, 2.6)
        }
      } else if (f.bossLaserT > 0) {
        f.bossLaserT -= dt
        const u = 1 - f.bossLaserT / 1.35
        const curEnd = f.bossSweepStart.clone().lerp(f.bossSweepEnd, u)
        f.beam.set(f.o.position, curEnd, 1.2 + 0.25 * sin(t * 28), 0.92)
        const beamDist = new T.Line3(f.o.position, curEnd).closestPointToPoint(pos, true, V()).distanceTo(pos)
        if (beamDist < 3.9 && roll <= 0 && hit <= 0) {
          applyPlayerDamage(155, pos)
          hit = 0.40; shake = max(shake, 0.78); burst(pos, '#42e8ff', 10)
        }
        if (f.bossLaserT <= 0) { f.beam.hide(); f.charge.visible = false; f.cool = 2.1 }
      } else {
        if (f.beam) f.beam.hide()
        if (canFire && (f.cool -= dt / (stats.enemyRateMul || 1)) < 0) {
          const aimDir = predictAim(f.o.position, 44, 0.62)
          if (rnd() < 0.40) {
            const sideV = V(0, 1, 0).cross(aimDir).normalize()
            const targetP = pos.clone().addScaledVector(vel, 0.35)
            f.bossSweepStart.copy(targetP).addScaledVector(sideV, -30).addScaledVector(aimDir, 40)
            f.bossSweepEnd.copy(targetP).addScaledVector(sideV, 30).addScaledVector(aimDir, 40)
            f.bossLaserWarn = 1.05
            sfx.sniperWarn()
          } else {
            for (const k of [-0.10, -0.03, 0.03, 0.10]) {
              bullet(f.o.position, aimDir.clone().applyAxisAngle(V(0, 1, 0), k).normalize(), true, { speed: 44, shooter: f })
            }
            f.cool = 1.65
          }
        }
        const charging = canFire && f.cool < 0.45
        f.charge.visible = charging
        if (charging) f.charge.scale.setScalar(0.65 + 1.0 * (1 - f.cool / 0.45))
      }
      continue
    }

    // --- PEREGRINE SNIPER TELEGRAPH LASER LOGIC ---
    if (f.kind === 'sniper') {
      if (f.sniperLock > 0) {
        f.sniperLock -= dt
        sniperWarning = true
        if (f.sniperLock > 0.42) f.sniperAim.lerp(pos.clone().addScaledVector(vel, 0.18), 1 - Math.exp(-10 * dt))
        f.beam.set(f.o.position, f.sniperAim, f.sniperLock < 0.42 ? 1.85 : 0.78, 0.88)
        f.charge.visible = true; f.charge.scale.setScalar(1.4 - f.sniperLock * 0.4)
        if (f.sniperLock <= 0) {
          f.beam.hide(); f.charge.visible = false
          const aimD = f.sniperAim.clone().sub(f.o.position).normalize()
          bullet(f.o.position, aimD, 'sniper', { speed: 142, shooter: f })
          vfx.spawnRailBeam(f.o.position, f.sniperAim, 0xff2488)
          sfx.shoot('railgun')
          f.cool = 3.1
        }
      } else {
        if (f.beam) f.beam.hide()
        f.charge.visible = false
        if (canFire && (f.cool -= dt) <= 0) {
          f.sniperLock = 1.45
          f.sniperAim.copy(pos)
          sfx.sniperWarn()
        }
      }
      continue
    }

    // --- ORBITAL CITADEL WARDEN / APEX BOSS AGGRESSIVE MULTI-PHASE AI ---
    if (f.kind === 'boss') {
      // Tactical Blink-Dash Reposition in Phase 2/3!
      if (canFire && f.bossPhase >= 2 && f.bossLaserT <= 0 && f.bossLaserWarn <= 0 && f.blinkCool <= 0) {
        f.blinkCool = f.bossPhase === 3 ? 4.2 : 6.0
        const sideB = V(0, 1, 0).cross(delta.clone().normalize()).normalize()
        f.offset.addScaledVector(sideB, (rnd() < 0.5 ? -1 : 1) * 34)
        shockwave(f.o.position, '#ffcf33', 95, 0.36)
      }
      if (f.bossLaserWarn > 0) {
        f.bossLaserWarn -= dt
        sniperWarning = true
        f.beam.set(f.o.position, f.bossSweepStart, 0.35, 0.55)
        f.charge.visible = true; f.charge.scale.setScalar(1.5 + (1 - f.bossLaserWarn) * 1.4)
        if (f.bossLaserWarn <= 0) {
          f.bossLaserT = 1.65
          sfx.bossLaser()
          vfx.triggerLight(f.o.position, 0xff1e58, 3.0)
        }
      } else if (f.bossLaserT > 0) {
        f.bossLaserT -= dt
        const u = 1 - f.bossLaserT / 1.65
        const curEnd = f.bossSweepStart.clone().lerp(f.bossSweepEnd, u)
        f.beam.set(f.o.position, curEnd, 1.5 + 0.3 * sin(t * 32), 0.95)
        const beamDist = new T.Line3(f.o.position, curEnd).closestPointToPoint(pos, true, V()).distanceTo(pos)
        if (beamDist < 4.4 && roll <= 0 && hit <= 0) {
          applyPlayerDamage(f.isApex ? 225 : 180, pos)
          hit = 0.42; shake = max(shake, 0.85); burst(pos, '#ff2455', 12)
        }
        if (f.bossLaserT <= 0) { f.beam.hide(); f.charge.visible = false; f.cool = f.bossPhase === 3 ? 1.8 : 2.5 }
      } else {
        if (f.beam) f.beam.hide()
        if (canFire && (f.cool -= dt / (stats.enemyRateMul || 1)) < 0) {
          const aimDir = predictAim(f.o.position, 46, 0.65)
          const rRoll = rnd()
          if (f.missileLock > 0) {
            // Handled below
          } else if (f.bossPhase >= 2 && rRoll < (f.bossPhase === 3 ? 0.34 : 0.28)) {
            const sideV = V(0, 1, 0).cross(aimDir).normalize()
            const targetP = pos.clone().addScaledVector(vel, 0.3)
            f.bossSweepStart.copy(targetP).addScaledVector(sideV, -34).addScaledVector(aimDir, 45)
            f.bossSweepEnd.copy(targetP).addScaledVector(sideV, 34).addScaledVector(aimDir, 45)
            f.bossLaserWarn = 1.05
            sfx.sniperWarn()
          } else if ((f.missileCool -= 1.8) <= 0 || rRoll < 0.50) {
            // Boss 4-Missile Homing Salvo Lock-On!
            f.missileLock = 1.35
            f.missileCool = f.bossPhase === 3 ? 6.5 : 8.5
            f.cool = 2.2
          } else if (f.bossPhase >= 2 && rRoll < 0.76) {
            // 8-Way Radial Spiral Curtain + Explosive Mortar Center!
            for (let k = 0; k < 8; k++) {
              const ang = (k / 8) * pi * 2 + t * 1.4
              const d2 = aimDir.clone().add(V(cos(ang) * 0.32, sin(ang) * 0.24, 0)).normalize()
              bullet(f.o.position, d2, true, { speed: 44, shooter: f, explosive: k % 4 === 0, blastR: 13.5, blastDmg: 155 })
            }
            f.cool = f.bossPhase === 3 ? 1.25 : 1.75
          } else {
            const half = f.bossPhase === 3 ? 3 : 2
            for (let k = -half; k <= half; k++) {
              const d2 = aimDir.clone().applyAxisAngle(V(0, 1, 0), k * 0.10).normalize()
              bullet(f.o.position, d2, true, { speed: 46, shooter: f, explosive: k === 0, blastR: 13, blastDmg: 145 })
            }
            f.cool = f.bossPhase === 3 ? 1.30 : 1.85
          }
        }
        if (f.missileLock > 0) {
          f.missileLock -= dt; rwrLocking++
          f.charge.visible = true; f.charge.scale.setScalar(1.4 + (1.35 - f.missileLock) * 1.1)
          if (f.missileLock <= 0) {
            f.charge.visible = false
            fireEnemyMissiles(f.o.position, f.bossPhase === 3 ? 5 : 4, f)
          }
        } else {
          const charging = canFire && f.cool < 0.45
          f.charge.visible = charging
          if (charging) f.charge.scale.setScalar(0.55 + 1.1 * (1 - f.cool / 0.45))
        }
      }
      continue
    }

    // --- THUNDER MINELAYER BOMBER: DROPS LIVE SHOOTABLE PROXIMITY PLASMA MINES + TWIN FLAK! ---
    if (f.kind === 'bomber') {
      if (canFire && (f.mineCool -= dt / (stats.enemyRateMul || 1)) <= 0) {
        f.mineCool = 4.2
        const dropP = f.o.position.clone().add(V((rnd() - 0.5) * 6, -3.5, (rnd() - 0.5) * 6))
        spawnPlasmaMine(dropP, f)
        vfx.spawnImpactFlare(dropP, 0xffa824, 1.2)
        callout(dropP, '前方有地雷，可以开枪引爆', '#ffbb59', 14)
      }
      if (canFire && (f.cool -= dt / (stats.enemyRateMul || 1)) < 0) {
        const aimDir = predictAim(f.o.position, 40, 0.55)
        for (const k of [-0.07, 0.07]) bullet(f.o.position, aimDir.clone().applyAxisAngle(V(0, 1, 0), k).normalize(), true, { speed: 40, shooter: f })
        f.cool = 2.0
      }
      f.charge.visible = canFire && f.mineCool < 0.7
      continue
    }

    // --- RONIN STRIKER MELEE DUELIST: TELEGRAPH -> HYPER-LUNGE SLASH! ---
    if (f.kind === 'berserker') {
      if (f.dashWarnT > 0) {
        f.dashWarnT -= dt
        sniperWarning = true
        f.beam.set(f.o.position, pos, 0.7 + (1 - f.dashWarnT) * 1.1, 0.85)
        f.charge.visible = true
        if (f.dashWarnT <= 0) {
          f.beam.hide(); f.charge.visible = false
          f.dashDir.copy(pos).sub(f.o.position).normalize()
          f.dashLungeT = 0.68
          sfx.bladeSlash(2)
          shockwave(f.o.position, '#ff2066', 80, 0.34)
        }
      } else if (f.dashLungeT <= 0) {
        if (f.beam) f.beam.hide()
        f.charge.visible = false
        if (canFire && d < 78 && (f.cool -= dt / (stats.enemyRateMul || 1)) <= 0) {
          f.dashWarnT = 0.72
          f.cool = 3.2
          sfx.sniperWarn()
          callout(f.o.position.clone().add(V(0, 3, 0)), '近战机冲过来了！[2] 换光刃反击，或 [Q] 闪避', '#ff4684', 17)
        } else if (canFire && d >= 78 && (f.cool -= dt / (stats.enemyRateMul || 1)) <= 0) {
          bullet(f.o.position, predictAim(f.o.position, 44, 0.58), true, { speed: 44, shooter: f })
          f.cool = 1.65
        }
      }
      continue
    }

    // --- AEGIS WEAVER TACTICAL SHIELD-SUPPORT DRONE (Projects Cyan Shield Tether to Nearest Warship!) ---
    if (f.kind === 'aegis_weaver') {
      let bestAlly = null, bestScore = Infinity
      for (const other of foes) {
        if (other === f || !other.o.visible || other.dying > 0 || other.kind === 'aegis_weaver' || other.kind === 'turret') continue
        const da = other.o.position.distanceTo(f.o.position)
        if (da < 115) {
          const score = da - (other.maxHp * 0.55)
          if (score < bestScore) { bestScore = score; bestAlly = other }
        }
      }
      if (f.supportTarget && f.supportTarget !== bestAlly && f.supportTarget.supportedBy === f) f.supportTarget.supportedBy = null
      f.supportTarget = bestAlly
      if (bestAlly) {
        bestAlly.supportedBy = f
        if (f.beam) f.beam.set(f.o.position, bestAlly.o.position, 0.72 + 0.18 * sin(t * 16), 0.85)
        if (bestAlly.shield <= 0 && bestAlly.staggerT <= 0 && (f.launchCool -= dt) <= 0) {
          f.launchCool = 6.5
          bestAlly.shield = 1; if (bestAlly.shieldMesh) bestAlly.shieldMesh.visible = true
          shockwave(bestAlly.o.position, '#42f8ff', 72, 0.34)
        }
      } else if (f.beam) {
        f.beam.hide()
      }
      if (canFire && (f.cool -= dt / (stats.enemyRateMul || 1)) < 0) {
        bullet(f.o.position, predictAim(f.o.position, 44, 0.55), true, { speed: 44, shooter: f })
        f.cool = 2.1
      }
      f.charge.visible = canFire && f.cool < 0.45
      continue
    }

    // --- SIEGE ARTILLERY MORTAR BARGE (Long-Range Telegraphed 3-Round Explosive Plasma Barrage!) ---
    if (f.kind === 'artillery_barge') {
      if (canFire && (f.cool -= dt / (stats.enemyRateMul || 1)) < 0) {
        const aimDir = predictAim(f.o.position, 40, 0.62)
        for (const k of [-0.11, 0, 0.11]) {
          const dShot = aimDir.clone().applyAxisAngle(V(0, 1, 0), k).add(V(0, 0.04, 0)).normalize()
          bullet(f.o.position.clone().add(V(0, 1.8, 0)), dShot, true, { speed: 40, shooter: f, explosive: true, blastR: 14.5, blastDmg: 150 })
        }
        vfx.spawnImpactFlare(f.o.position.clone().add(V(0, 1.8, 0)), 0xff8c24, 1.8)
        f.cool = 2.65
      }
      const charging = canFire && f.cool < 0.65
      f.charge.visible = charging
      if (charging) f.charge.scale.setScalar(0.8 + 1.1 * (1 - f.cool / 0.65))
      continue
    }

    // --- VALKYRIE RIVAL ACE MECHA (High-Speed Blink-Dash + Twin Plasma Bursts + 2-Missile Lock!) ---
    if (f.kind === 'valkyrie_ace') {
      if (canFire && (f.blinkCool -= dt) <= 0) {
        f.blinkCool = 4.2 + rnd() * 2.2
        const sideV = V(0, 1, 0).cross(delta.clone().normalize()).normalize()
        const oldP = f.o.position.clone()
        f.flankSign = -f.flankSign
        f.aiPos.addScaledVector(sideV, f.flankSign * 26).add(V(0, (rnd() - 0.35) * 10, 0))
        resolveSolidPoint(world, oldP, f.aiPos, clearR, terrainHeight)
        f.o.position.copy(f.aiPos)
        if (f.beam) f.beam.set(oldP, f.o.position, 0.35, 0.72)
        vfx.spawnImpactFlare(oldP, 0xff3460, 1.35)
        vfx.spawnImpactFlare(f.o.position, 0xff3460, 1.55)
        sfx.dodge()
      } else if (f.beam && f.blinkCool < 3.95) {
        f.beam.hide()
      }
      if (f.missileLock > 0) {
        f.missileLock -= dt; rwrLocking++
        f.charge.visible = true; f.charge.scale.setScalar(1.15 + (1.1 - f.missileLock) * 0.8)
        if (f.missileLock <= 0) {
          f.charge.visible = false
          fireEnemyMissiles(f.o.position, 2, f)
          f.missileCool = 7.2
        }
      } else if (canFire && (f.missileCool -= dt) <= 0 && d < 150) {
        f.missileLock = 1.1
      } else if (canFire && (f.cool -= dt / (stats.enemyRateMul || 1)) < 0) {
        const aimDir = predictAim(f.o.position, 52, 0.74)
        for (const k of [-0.032, 0.032]) bullet(f.o.position, aimDir.clone().applyAxisAngle(V(0, 1, 0), k).normalize(), true, { speed: 52, shooter: f })
        f.cool = 0.72 + rnd() * 0.28
      }
      f.charge.visible = f.missileLock > 0 || (canFire && f.cool < 0.25)
      continue
    }

    // --- AEGIS SKY-DESTROYER CRUISER & CATAMARAN SKY DREADNOUGHT (Prism/Crimson Beam + Flak + Missile Salvo!) ---
    if (f.kind === 'cruiser' || f.kind === 'dreadnought') {
      const isDread = f.kind === 'dreadnought'
      if (f.missileLock > 0) {
        f.missileLock -= dt; rwrLocking++
        f.charge.visible = true; f.charge.scale.setScalar(1.4 + (1.45 - f.missileLock) * 0.9)
        if (f.missileLock <= 0) {
          f.charge.visible = false
          fireEnemyMissiles(f.o.position, isDread ? 6 : 4, f)
          f.missileCool = isDread ? 7.6 : 8.5
        }
      } else if (f.bossLaserWarn > 0) {
        f.bossLaserWarn -= dt; sniperWarning = true
        f.beam.set(f.o.position, f.bossSweepStart, 0.32, 0.58)
        f.charge.visible = true; f.charge.scale.setScalar(1.4 + (1 - f.bossLaserWarn) * 1.1)
        if (f.bossLaserWarn <= 0) { f.bossLaserT = 1.4; sfx.bossLaser(); vfx.triggerLight(f.o.position, 0x42e8ff, 2.8) }
      } else if (f.bossLaserT > 0) {
        f.bossLaserT -= dt
        const u = 1 - f.bossLaserT / 1.4
        const curEnd = f.bossSweepStart.clone().lerp(f.bossSweepEnd, u)
        f.beam.set(f.o.position, curEnd, 1.35 + 0.25 * sin(t * 28), 0.94)
        const beamDist = new T.Line3(f.o.position, curEnd).closestPointToPoint(pos, true, V()).distanceTo(pos)
        if (beamDist < 4.2 && roll <= 0 && hit <= 0) { applyPlayerDamage(165, pos); hit = 0.40; shake = max(shake, 0.80) }
        if (f.bossLaserT <= 0) { f.beam.hide(); f.charge.visible = false; f.cool = 2.0 }
      } else {
        if (f.beam) f.beam.hide()
        if (canFire && (f.missileCool -= dt) <= 0 && d < 220) {
          f.missileLock = 1.45
        } else if (canFire && (f.cool -= dt / (stats.enemyRateMul || 1)) < 0) {
          const aimDir = predictAim(f.o.position, 44, 0.65)
          if (rnd() < 0.36) {
            const sideV = V(0, 1, 0).cross(aimDir).normalize()
            const targetP = pos.clone().addScaledVector(vel, 0.32)
            f.bossSweepStart.copy(targetP).addScaledVector(sideV, -32).addScaledVector(aimDir, 42)
            f.bossSweepEnd.copy(targetP).addScaledVector(sideV, 32).addScaledVector(aimDir, 42)
            f.bossLaserWarn = 1.05; sfx.sniperWarn()
          } else {
            // Explosive AoE Flak Broadside!
            for (const k of (isDread ? [-0.14, -0.07, 0, 0.07, 0.14] : [-0.09, 0, 0.09])) {
              bullet(f.o.position.clone().add(V(k * 35, 1.8, 0)), aimDir.clone().applyAxisAngle(V(0, 1, 0), k).normalize(), true, { speed: isDread ? 46 : 42, shooter: f, explosive: true, blastR: isDread ? 15.0 : 13.5, blastDmg: isDread ? 165 : 145 })
            }
            f.cool = 1.75
          }
        }
        f.charge.visible = canFire && f.cool < 0.45
      }
      continue
    }

    // --- VIPER HEAVY GUNSHIP (Explosive Flak Bursts + Twin Homing Missiles!) ---
    if (f.kind === 'gunship') {
      if (f.missileLock > 0) {
        f.missileLock -= dt; rwrLocking++
        f.charge.visible = true
        if (f.missileLock <= 0) {
          f.charge.visible = false
          fireEnemyMissiles(f.o.position, 2, f)
          f.missileCool = 7.8
        }
      } else {
        if (canFire && (f.missileCool -= dt) <= 0 && d < 185) {
          f.missileLock = 1.35
        } else if (canFire && (f.cool -= dt / (stats.enemyRateMul || 1)) < 0) {
          const aimDir = predictAim(f.o.position, 44, 0.65)
          for (const k of [-0.06, 0, 0.06]) {
            bullet(f.o.position.clone().add(V(0, -1.1, 0)), aimDir.clone().applyAxisAngle(V(0, 1, 0), k).normalize(), true, { speed: 44, shooter: f, explosive: true, blastR: 12, blastDmg: 125 })
          }
          f.cool = 1.85
        }
        f.charge.visible = canFire && f.cool < 0.42
      }
      continue
    }

    // --- CRIMSON VANGUARD RIVAL MECH (5-Way Spread + Explosive Mortar + Homing Missiles!) ---
    if (f.kind === 'vanguard') {
      f.vgMeleeCool = (f.vgMeleeCool ?? 3.5) - dt
      f.recoil = max(0, (f.recoil || 0) - dt * 5)
      if (f.vgMode === 'warn' || f.vgMode === 'lunge') continue
      if (canFire && f.vgMode === '' && f.vgMeleeCool <= 0 && f.missileLock <= 0 && d > 24 && d < 88) {
        f.vgMode = 'warn'; f.vgT = 0.9; f.charge.visible = false
        sfx.sniperWarn()
        callout(f.o.position.clone().add(V(0, 5, 0)), '重甲机拔出光刃，准备突进！[2] 光刃反击或 [Q] 闪避', '#ff4684', 17)
        continue
      }
      if (f.missileLock > 0) {
        f.missileLock -= dt; rwrLocking++
        f.charge.visible = true
        if (f.missileLock <= 0) {
          f.charge.visible = false
          fireEnemyMissiles(f.o.position, 2, f)
          f.missileCool = 7.2
        }
      } else {
        if (canFire && (f.missileCool -= dt) <= 0 && d < 175) {
          f.missileLock = 1.3
        } else if (canFire && (f.cool -= dt / (stats.enemyRateMul || 1)) < 0) {
          const aimDir = predictAim(f.o.position, 46, 0.66)
          const muzzle = f.o.userData.rig?.muzzle ? f.o.userData.rig.muzzle.getWorldPosition(V()) : f.o.localToWorld(V(-1.74, -0.10, 5.35))
          const mDir = pos.clone().sub(muzzle).normalize().lerp(aimDir, 0.6).normalize()
          vfx.spawnMuzzleFlash(muzzle, mDir, 'vulcan'); vfx.spawnImpactFlare(muzzle, 0xffa832, 1.3)
          f.recoil = 1
          if (rnd() < 0.45) {
            bullet(muzzle, mDir, true, { speed: 46, shooter: f, explosive: true, blastR: 13, blastDmg: 138 })
          } else {
            for (const k of [-0.11, -0.055, 0, 0.055, 0.11]) {
              bullet(muzzle, mDir.clone().applyAxisAngle(V(0, 1, 0), k).normalize(), true, { speed: 46, shooter: f })
            }
          }
          f.cool = 1.65
        }
        f.charge.visible = canFire && f.cool < 0.42
      }
      continue
    }

    // --- AGGRESSIVE HUNTER / CRIMSON ACE (PREDICTIVE BURSTS), HEAVY (4-ROUND SPREAD) & TURRET AI ---
    if ((f.kind === 'hunter' || f.kind === 'interceptor') && f.burstLeft > 0) {
      if ((f.burstGap -= dt) <= 0) {
        f.burstLeft--
        f.burstGap = f.kind === 'interceptor' ? 0.095 : 0.14
        if (canFire) bullet(f.o.position, predictAim(f.o.position, f.kind === 'interceptor' ? 46 : 38, 0.62), true, { speed: f.kind === 'interceptor' ? 46 : 38, shooter: f })
      }
    } else if (canFire && (f.cool -= dt / (stats.enemyRateMul || 1)) < 0) {
      if (f.kind === 'heavy') {
        const aimDir = predictAim(f.o.position, 42, 0.62)
        for (const k of [-0.09, -0.03, 0.03, 0.09]) {
          bullet(f.o.position, aimDir.clone().applyAxisAngle(V(0, 1, 0), k).normalize(), true, { speed: 42, shooter: f })
        }
        f.cool = 1.80
      } else if (f.kind === 'turret') {
        const aimDir = predictAim(f.o.position.clone().add(V(0, 1.2, 0)), 48, 0.68)
        bullet(f.o.position.clone().add(V(0, 1.2, 0)), aimDir, true, { speed: 48, shooter: f, explosive: true, blastR: 11, blastDmg: 115 })
        f.cool = 1.35
      } else if (f.kind === 'interceptor') {
        f.burstLeft = 4; f.burstGap = 0
        f.cool = 1.55
      } else {
        f.burstLeft = 3; f.burstGap = 0
        f.cool = 1.95
      }
    }
    const charging = canFire && f.cool < 0.45
    f.charge.visible = charging
    if (charging) f.charge.scale.setScalar(0.55 + 1.1 * (1 - f.cool / 0.45))
  }

  // Update Enemy Homing Missiles & Battlefield-Style RWR Alarm Audio!
  flareCool = max(0, flareCool - dt); blastGrace = max(0, blastGrace - dt)
  let activeTrackingMissiles = 0
  for (let i = enemyMissiles.length - 1; i >= 0; i--) {
    const em = enemyMissiles[i]
    em.age += dt; em.life -= dt
    const p = em.o.position, prevP = p.clone()
    const goal = em.decoyed ? em.decoyPos : pos
    if (!em.decoyed) activeTrackingMissiles++
    const desired = goal.clone().sub(p)
    const distGoal = desired.length()
    if (em.age > 0.24 && distGoal > 0.1) {
      desired.normalize().multiplyScalar(em.decoyed ? 76 : 64)
      em.v.lerp(desired, 1 - Math.exp(-(em.decoyed ? 7.5 : 4.2) * dt))
    }
    p.addScaledVector(em.v, dt)
    em.o.lookAt(p.clone().add(em.v))
    if ((em.smokeT -= dt) <= 0) {
      em.smokeT = 0.032
      burst(p, em.decoyed ? '#ffcf33' : '#ff3248', 1, 'spark')
      burst(p, '#2c222a', 1, 'smoke')
    }
    const stepLen = prevP.distanceTo(p)
    let boom = em.life <= 0 || p.y <= 0.4
    if (!boom && stepLen > 0.01 && world.distance(prevP, em.v.clone().normalize(), stepLen) < stepLen) boom = true
    if (!boom && !em.decoyed && distGoal < 5.6) boom = true
    if (!boom && em.decoyed && distGoal < 4.5) boom = true
    if (boom) {
      spawnExplosion(p, em.decoyed ? 0.9 : 1.35)
      shockwave(p, em.decoyed ? '#ffcf33' : '#ff2e50', em.decoyed ? 65 : 110, 0.38)
      sfx.explode(em.decoyed ? 0.72 : 1.15, 'missile', spatialPan(p))
      if (!em.decoyed) applyBlastDamage(p, 14.5, 165 * (1 + (state.threatLevel - 1) * 0.2), { hitPlayer: true })
      scene.remove(em.o)
      enemyMissiles.splice(i, 1)
    }
  }
  if (active && !nearHub) {
    if (activeTrackingMissiles > 0) {
      if ((rwrBeepT -= dt) <= 0) { rwrBeepT = 0.13; sfx.rwrBeep(true) }
    } else if (rwrLocking > 0) {
      if ((rwrBeepT -= dt) <= 0) { rwrBeepT = 0.28; sfx.rwrBeep(false) }
    } else {
      rwrBeepT = 0
    }
  }

  swing(phase)
  if (shooting) {
    const wDef = stats.weapon
    const aim = cam.position.clone().addScaledVector(dir, 140)
    // Pure manual aim: only tiny 12% ADS-only reticle magnetism when dead-on (dot > 0.994)
    if (aimFactor > 0.55 && target?.o.visible && target.dying <= 0) {
      const toT = target.o.position.clone().sub(cam.position)
      const tDist = toT.length()
      if (tDist > 4 && tDist < 240 && toT.normalize().dot(dir) > 0.994) {
        const retPt = cam.position.clone().addScaledVector(dir, tDist)
        aim.copy(retPt).lerp(target.o.position, 0.12)
      }
    }
    const shotOrigin = arsenal.getMuzzleWorld(V())
    const aimPt = aim.clone()
    const baseDir = aim.sub(shotOrigin).normalize()
    vfx.spawnMuzzleFlash(shotOrigin, baseDir, wDef.id)
    const aimDist = shotOrigin.distanceTo(aimPt)
    const pgMul = paleGhostBuff > 0 ? (1 + paleGhostBuff * 0.40) : 1
    if (paleGhostBuff > 0) paleGhostBuff = 0
    const shotDmg = stats.weaponDmg * (overchargedMag ? 1.25 : 1) * pgMul
    for (let p = 0; p < wDef.pellets; p++) {
      const sd = baseDir.clone()
      if (wDef.spread > 0) { const sp = wDef.spread * (1 - 0.65 * aimFactor); sd.x += (rnd() - 0.5) * sp; sd.y += (rnd() - 0.5) * sp; sd.z += (rnd() - 0.5) * sp; sd.normalize() }
      bullet(shotOrigin, sd, false, {
        weapon: wDef.id, speed: wDef.speed, dmg: shotDmg, scale: wDef.scale,
        homingTarget: (wDef.homing > 0 && state.settings?.aimAssist !== false && target?.o.visible && target.dying <= 0) ? target : null,
        homing: wDef.homing || 0, hitR: wDef.hitR || 0.45, proxR: wDef.proxR || 0, pierce: !!wDef.pierce,
      })
      if (wDef.id !== 'railgun' && wDef.id !== 'gauss_cannon') vfx.spawnTracerStreak(shotOrigin, sd, wDef.id, aimDist)
    }
    if (wDef.id === 'railgun' || wDef.id === 'gauss_cannon') {
      vfx.spawnRailBeam(shotOrigin, aimPt, wDef.id === 'gauss_cannon' ? 0xd874ff : 0xff2c88)
      shake = max(shake, wDef.id === 'gauss_cannon' ? 0.36 : 0.30)
    } else if (wDef.id === 'solaris' || wDef.id === 'singularity') {
      vfx.triggerLight(shotOrigin, wDef.id === 'singularity' ? 0xb85cff : 0x62fff4, 1.65)
      shake = max(shake, 0.28)
    } else {
      const right = V(1, 0, 0).applyQuaternion(rig.quaternion), up = V(0, 1, 0).applyQuaternion(rig.quaternion)
      vfx.spawnCasing(arsenal.getBreechWorld(V()), right, up, vel)
    }
    if (overdriveTime <= 0) mag--
    if (!mag) { overchargedMag = false; if (reserve > 0) startReload() }
    const strikerRof = stats.striker2 ? (1 + strikerStacks * 0.01) : 1
    fire = (wDef.fireRate * (overdriveTime > 0 ? 0.84 : 1)) / strikerRof + max(-dt, fire)
    shotKick = 0.072
    arsenal.triggerRecoil(wDef.id === 'railgun' ? 1.6 : wDef.id === 'gauss_cannon' ? 1.48 : wDef.id === 'singularity' ? 1.52 : wDef.id === 'solaris' ? 1.38 : wDef.id === 'scatter' ? 1.35 : wDef.id === 'burst_rifle' ? 0.78 : wDef.id === 'vulcan' ? 0.55 : 0.85)
    sfx.shoot(wDef.id)
  }
  projectiles()
  updateSlashWaves()
  updateMissiles()
  vfx.update(dt, pos, vel)
  const spdKmh = vel.length() * 3.6
  machBoomCd = max(0, (machBoomCd || 0) - dt)
  if (active && boost && spdKmh >= 260 && prevSpdKmh < 252 && machBoomCd <= 0) {
    machBoomCd = 4.5
    vfx.spawnSonicBoom(pos, forward(), 1.65, overdriveTime > 0 ? 0xffdf48 : 0x78f4ff)
    shake = max(shake, 0.32)
    chroma.value = max(chroma.value, 0.55)
  }
  prevSpdKmh = spdKmh
  waterSprayT = max(0, (waterSprayT || 0) - dt)
  if (active && spdKmh > 110 && pos.y < 10.5 && sampleFloor(pos.x, pos.z) <= 0.35 && waterSprayT <= 0) {
    waterSprayT = 0.055
    const backP = pos.clone().addScaledVector(forward(), -4.2)
    backP.y = 0.35
    vfx.spawnWaterSplash(backP, 5, 0.85)
    burst(backP, '#d8f8ff', 2, 'spark')
  }
  advanceWake(hero, vel.length(), dt)

  if (hp <= 0) {
    stopArena(); stopTrial()
    recallTimer = 1.8; boost = false; overdriveTime = 0
    toast('机甲受损，正在返回母舰…', 1.8)
    sfx.overload()
  }

  const aliveFoes = foes.filter(f => f.o.visible && f.dying <= 0)
  $('score').innerHTML = `<b>探索</b> ${currentRegion.zh}　<em>合金</em> ${state.alloy}　<em>晶核</em> ${state.cores}`
  $('speed').textContent = Math.round(vel.length() * 3.6) + ' 公里/小时　' + Math.round(pos.y) + ' 米'
  prevSniperWarning = sniperWarning
  draw(target, nearHub, aliveFoes, sniperWarning)
}

const _projTmp = V()
function project(p) {
  _projTmp.copy(p).project(cam)
  return _projTmp.z > 1 || _projTmp.z < 0 ? null : [(_projTmp.x + 1) * w / 2, (1 - _projTmp.y) * h / 2]
}

function draw(target, nearHub = false, aliveFoes = [], sniperWarning = false) {
  const c = ctx; c.clearRect(0, 0, w, h)
  function stroke(color, width) { c.lineWidth = width; c.strokeStyle = color; c.stroke() }
  function label(s, x, y, col, size = 16) {
    c.font = 'italic 1000 ' + size + 'px Arial, "PingFang SC", sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#0d1124'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y)
  }

  for (const rv of relicVaults) if (!rv.found && (!activeTrial || scanMarkTime > 0)) {
    const d = rv.o.position.distanceTo(pos)
    if (d < (scanMarkTime > 0 ? stats.scanRadius : 220)) {
      const q = project(rv.o.position)
      if (q) label(`✦ 遗迹 · ${rv.zh} ${Math.round(d)} 米`, q[0], q[1] - 20, '#ffd24a', 15)
    }
  }
  // Safe South Bay live-fire training target markers (calm onboarding!)
  for (const tt of trainingTargets) {
    if (!tt.alive) continue
    const d = Math.round(tt.o.position.distanceTo(pos))
    if (d > 220) continue
    const q = project(tt.o.position)
    if (!q) continue
    c.save()
    c.strokeStyle = '#52ffff'; c.lineWidth = 2.0
    c.beginPath(); c.arc(q[0], q[1], 14, 0, pi * 2); c.stroke()
    c.restore()
    label(`◎ ${tt.name} ${d} 米`, q[0], q[1] - 20, '#52ffff', 13)
  }
  // Crisp Destiny-style golden target markers on active Resonance Shield Orbs!
  for (const orb of resonanceOrbs) {
    if (!orb.alive) continue
    const q = project(orb.o.position)
    if (!q) continue
    const d = Math.round(orb.o.position.distanceTo(pos))
    if (d > 260) continue
    c.save()
    c.translate(q[0], q[1])
    c.rotate(pi * 0.25)
    c.strokeStyle = '#ffdf48'; c.lineWidth = 2.4
    c.strokeRect(-11, -11, 22, 22)
    c.restore()
    label(`✦ 护盾节点 ${d} 米`, q[0], q[1] - 20, '#ffdf48', 13)
  }
  if (scanMarkTime > 0) {
    for (const r of relays) if (!r.cleared) {
      const d = r.o.position.distanceTo(pos)
      if (d < stats.scanRadius) { const q = project(r.o.position); if (q) label(`◆ ${r.name} ${Math.round(d)} 米`, q[0], q[1] - 18, '#ff4a68', 15) }
    }
    for (const cr of crystals) if (!cr.mined) {
      const d = cr.o.position.distanceTo(pos)
      if (d < stats.scanRadius) { const q = project(cr.o.position); if (q) label(`◇ 晶核 ${Math.round(d)} 米`, q[0], q[1] - 14, '#52ffff', 14) }
    }
    for (const pk of pickups) if (pk.visible) {
      const d = pk.position.distanceTo(pos)
      if (d < stats.scanRadius) { const q = project(pk.position); if (q) label(`▣ 黑匣子 ${Math.round(d)} 米`, q[0], q[1] - 14, '#9effb6', 13) }
    }
  }

  // Enemy target brackets & HP bars
  for (const f of aliveFoes) {
    const dist = f.o.position.distanceTo(pos)
    const isMajor = f.kind === 'boss' || f.kind === 'dreadnought' || f.kind === 'titan' || f.kind === 'carrier' || f.kind === 'cruiser' || !!f.subBossId
    const isElite = f.kind === 'gunship' || f.kind === 'vanguard' || f.kind === 'valkyrie_ace' || f.kind === 'heavy' || f.kind === 'sniper' || f.kind === 'artillery_barge' || f.kind === 'aegis_weaver'
    const visRange = scanMarkTime > 0 ? stats.scanRadius : isMajor ? 360 : isElite ? 235 : 135
    if (dist > visRange || !active) continue
    const q = project(f.o.position)
    if (!q) continue
    const locked = target === f
    const rad = T.MathUtils.clamp(h * (f.kind === 'boss' || f.kind === 'dreadnought' ? 4.2 : (f.kind === 'titan' || f.kind === 'carrier' || f.kind === 'cruiser') ? 3.4 : (f.kind === 'gunship' || f.kind === 'vanguard' || f.kind === 'valkyrie_ace') ? 2.1 : 1.15) / max(12, dist), 20, 112)
    if (Math.hypot(q[0] - w / 2, q[1] - h / 2) > 42 || isMajor || isElite || f.staggerT > 0) {
      const tag = f.staggerT > 0 ? '⚡ 已失衡' : f.subBossName ? `★ ${f.subBossName}` : f.kind === 'boss' ? '★ 大坝守卫' : f.kind === 'dreadnought' ? '★ 重型战舰' : f.kind === 'cruiser' ? '★ 巡洋舰' : f.kind === 'carrier' ? '★ 无人机母舰' : f.kind === 'titan' ? '★ 攻城舰' : f.kind === 'valkyrie_ace' ? '◆ 王牌战机' : f.kind === 'artillery_barge' ? '◆ 重炮舰' : f.kind === 'aegis_weaver' ? '✦ 支援机' : f.missileLock > 0 ? '▲ 导弹已锁定你' : f.sniperLock > 0 ? '▲ 狙击机已瞄准' : f.kind === 'gunship' ? '◆ 炮艇' : f.kind === 'vanguard' ? '◆ 重甲机' : f.charge.visible ? '!' : f.kind === 'heavy' ? '◆' : f.kind === 'sniper' ? '◇' : f.kind === 'turret' ? '▣' : '▼'
      label(tag, q[0], q[1] - rad - 12, f.staggerT > 0 ? '#ffcf33' : (f.missileLock > 0 || f.sniperLock > 0 || f.charge.visible) ? '#ff2b4a' : isMajor ? '#ffcf33' : (f.kind === 'gunship' || f.kind === 'vanguard') ? '#ff8b3d' : locked ? '#ffcc31' : f.kind === 'sniper' ? '#ff5ce8' : '#ff425d', f.charge.visible || isMajor || f.staggerT > 0 || f.missileLock > 0 ? 19 : 15)
    }
    if (locked) {
      const br = rad * (1 + 0.08 * sin(t * 18)), arm = max(7, br * 0.34)
      c.save(); c.translate(q[0], q[1])
      c.strokeStyle = '#0d1124'; c.lineWidth = 5
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { c.beginPath(); c.moveTo(sx * br, sy * (br - arm)); c.lineTo(sx * br, sy * br); c.lineTo(sx * (br - arm), sy * br); c.stroke() }
      c.strokeStyle = '#ffcc31'; c.lineWidth = 2.5
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { c.beginPath(); c.moveTo(sx * br, sy * (br - arm)); c.lineTo(sx * br, sy * br); c.lineTo(sx * (br - arm), sy * br); c.stroke() }
      c.restore()
    }
    if (f.hp < f.maxHp || locked || isMajor || isElite) {
      const bw = max(36, rad * (isMajor ? 2.1 : 1.3)), bh = isMajor ? 8 : 5, bx = q[0] - bw / 2, by = q[1] - rad - 4
      c.fillStyle = '#0d1124cc'; c.fillRect(bx - 2, by - 2, bw + 4, bh + 4)
      c.fillStyle = f.hitFlash > 0 ? '#ffffff' : f.shield > 0 ? '#4ef6ff' : '#ff3b54'
      c.fillRect(bx, by, bw * (f.hp / f.maxHp), bh)
      if (f.acsMax > 0) {
        const ay = by + bh + 3, ah = 3
        c.fillStyle = '#0d1124cc'; c.fillRect(bx - 1, ay - 1, bw + 2, ah + 2)
        const acsPct = f.staggerT > 0 ? (f.staggerT / 1.95) : (f.acs / f.acsMax)
        c.fillStyle = f.staggerT > 0 ? (sin(t * 26) > 0 ? '#ffffff' : '#ffcf33') : acsPct > 0.78 ? '#ff7b24' : '#ffbf32'
        c.fillRect(bx, ay, bw * min(1, max(0, acsPct)), ah)
      }
    }
    // Colossal Warship & Boss Exposed Reactor Core Weakpoint Marker
    if (f.weakpoint && !f.weakBroken && dist < 245) {
      f.weakpoint.rotation.y += dt * 2.2
      f.weakpoint.rotation.x = sin(t * 3.5 + f.phase) * 0.35
      const wpPos = f.weakpoint.getWorldPosition(_wpTmp)
      const qWp = project(wpPos)
      if (qWp) {
        c.save()
        c.translate(qWp[0], qWp[1])
        c.rotate(pi * 0.25)
        const wr = locked ? 9.5 + 1.5 * sin(t * 14) : 7.5
        c.strokeStyle = '#0d1124'; c.lineWidth = 4; c.strokeRect(-wr, -wr, wr * 2, wr * 2)
        c.strokeStyle = '#ffdf48'; c.lineWidth = 2.0; c.strokeRect(-wr, -wr, wr * 2, wr * 2)
        c.restore()
        if (locked || dist < 145) label('◎ 反应堆', qWp[0], qWp[1] - 16, '#ffdf48', 11)
      }
    }
  }

  // Ballistic Lead Pip Indicator for Manual-Aim Gunplay (Ace Combat / Star Citizen style!)
  if (active && target?.o.visible && target.dying <= 0) {
    const tDist = target.o.position.distanceTo(pos)
    if (tDist > 10 && tDist < 270 && target.velocity.lengthSq() > 4) {
      const wSpd = max(65, stats.weapon?.speed || 220)
      const flight = min(1.35, tDist / wSpd)
      const leadPos = target.o.position.clone().addScaledVector(target.velocity, flight)
      const qT = project(target.o.position), qL = project(leadPos)
      if (qT && qL) {
        const onLead = Math.hypot(qL[0] - w / 2, qL[1] - h / 2) < 28
        c.save()
        c.strokeStyle = onLead ? '#ffdf48aa' : '#52ffff77'
        c.lineWidth = 1.6
        c.setLineDash([4, 4])
        c.beginPath(); c.moveTo(qT[0], qT[1]); c.lineTo(qL[0], qL[1]); c.stroke()
        c.setLineDash([])
        const pr = onLead ? 12 + 1.8 * sin(t * 22) : 10
        c.strokeStyle = '#0d1124'; c.lineWidth = 4.2
        c.beginPath(); c.arc(qL[0], qL[1], pr, 0, pi * 2); c.stroke()
        c.strokeStyle = onLead ? '#ffdf48' : '#52ffff'; c.lineWidth = 2.1
        c.beginPath(); c.arc(qL[0], qL[1], pr, 0, pi * 2); c.stroke()
        c.fillStyle = onLead ? '#ffdf48' : '#52ffff'
        c.beginPath(); c.arc(qL[0], qL[1], 2.4, 0, pi * 2); c.fill()
        c.restore()
        if (onLead) label('瞄准这里', qL[0], qL[1] - pr - 7, '#ffdf48', 11)
      }
    }
  }

  // Incoming Enemy Homing Missile 3D Warning Brackets & Off-Screen Edge Chevrons
  if (active && enemyMissiles.length > 0) {
    const pulseM = 0.65 + 0.35 * sin(t * 28)
    for (const em of enemyMissiles) {
      if (em.decoyed) continue
      const md = Math.round(em.o.position.distanceTo(pos))
      const qm = project(em.o.position)
      const onScr = qm && qm[0] > 32 && qm[0] < w - 32 && qm[1] > 32 && qm[1] < h - 32
      if (onScr) {
        c.save()
        c.translate(qm[0], qm[1])
        c.rotate(pi * 0.25)
        c.globalAlpha = pulseM
        c.strokeStyle = '#0d1124'; c.lineWidth = 4.5; c.strokeRect(-11, -11, 22, 22)
        c.strokeStyle = '#ff2848'; c.lineWidth = 2.4; c.strokeRect(-11, -11, 22, 22)
        c.restore()
        label(`▲ 导弹 ${md} 米`, qm[0], qm[1] - 18, '#ff3352', 13)
      } else {
        const loc = em.o.position.clone().applyMatrix4(cam.matrixWorldInverse)
        const ang = Math.atan2(-loc.y, loc.x)
        const rx = w * 0.36, ry = h * 0.36
        const ex = w / 2 + cos(ang) * rx, ey = h / 2 + sin(ang) * ry
        c.save()
        c.translate(ex, ey)
        c.rotate(ang)
        c.globalAlpha = pulseM
        c.fillStyle = '#ff2848'; c.strokeStyle = '#0d1124'; c.lineWidth = 3
        c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -9); c.lineTo(-3, 0); c.lineTo(-8, 9); c.closePath()
        c.stroke(); c.fill()
        c.restore()
        label(`导弹 ${md} 米`, ex, ey - 14, '#ff3352', 12)
      }
    }
  }

  c.save(); c.translate(w / 2, h / 2)
  if (flash > 0) label('×', 0, 6, '#ff4346', 28)
  if (boost || hit > 0 || lungeTime > 0) {
    const count = 48
    c.fillStyle = hit > 0 ? '#ff244677' : overdriveTime > 0 ? '#ffcf3388' : lungeTime > 0 ? '#52ffff88' : '#ffffff72'
    for (let i = 0; i < count; i++) {
      c.rotate(2.4); const a = 0.62 + 0.38 * abs(sin(i * 13 + t * 8))
      c.beginPath(); c.moveTo(h * a * 0.78, 0); c.lineTo(w, -5); c.lineTo(w, 5); c.fill()
    }
  }
  c.restore()

  // Crisp Anime Jet Thruster Flames (streamlined for high FPS!)
  if (!nearCamera) for (const [j, jet] of jets.entries()) {
    const origin = project(jet.localToWorld(V())), tip = project(jet.localToWorld(V(0, 0, 2.25)))
    if (!origin || !tip) continue
    const [x, y] = origin
    const glow = c.createRadialGradient(x, y, 0, x, y, h * 0.048)
    glow.addColorStop(0, '#efffff'); glow.addColorStop(0.29, overdriveTime > 0 ? '#ffd85888' : '#76d9ff78'); glow.addColorStop(0.62, '#ff32693a'); glow.addColorStop(1, '#fc396000')
    c.fillStyle = glow; c.fillRect(x - h * 0.048, y - h * 0.048, h * 0.096, h * 0.096)
    c.save(); c.translate(x, y); c.rotate(Math.atan2(tip[1] - y, tip[0] - x))
    const len = Math.hypot(tip[0] - x, tip[1] - y) * (j % 2 === 0 ? 0.91 : 0.68) * (overdriveTime > 0 ? 1.25 : 1)
    const depth = h * (j % 2 ? 0.026 : 0.018)
    for (let k = 0; k < 4; k++) {
      c.save()
      c.scale(len * (1.01 - 0.11 * k + 0.069 * sin(time.value * 46 + j + k)), depth * (1 - k * 0.185))
      c.fillStyle = overdriveTime > 0 ? ['#1ad4ff', '#62f8ff', '#ffe268', '#fffbea'][k] : ['#eb156b', '#ff8434', '#ffdc67', '#fffbea'][k]
      c.beginPath(); c.moveTo(0.01, 0); c.lineTo(0.16, -0.61); c.lineTo(0.4, -0.85); c.lineTo(0.32, -0.44); c.lineTo(0.79, -0.55); c.lineTo(0.68, -0.2); c.lineTo(1, 0); c.lineTo(0.64, 0.175); c.lineTo(0.73, 0.51); c.lineTo(0.41, 0.43); c.lineTo(0.51, 0.8); c.lineTo(0.18, 0.44); c.closePath(); c.fill()
      c.restore()
    }
    c.globalCompositeOperation = 'lighter'
    for (let k = 0; k < 10; k++) {
      const u = (k * 0.618 + time.value * 2.4) % 1, offset = sin(k * 147 + j) * h * 0.025 * u
      c.beginPath(); c.moveTo(u * len, offset); c.lineTo(u * len + len * (0.04 + 0.30 * (k % 3 === 0)), offset * 1.32)
      stroke(['#ff448bcc', '#ff9423cc', '#ffe66bdd'][k % 3], h * (0.0014 + 0.0009 * (k % 2)))
    }
    c.restore()
  }

  if (!nearCamera && shotKick > 0) {
    const q = project(arsenal.getMuzzleWorld(V()))
    if (q) {
      c.save(); c.translate(...q)
      const r = h * 0.042 * shotKick / 0.072
      const glow = c.createRadialGradient(0, 0, 0, 0, 0, r)
      glow.addColorStop(0, '#ffffff'); glow.addColorStop(0.26, '#ffd97adf'); glow.addColorStop(0.58, '#ff7a2488'); glow.addColorStop(1, '#ff4a1c00')
      c.fillStyle = glow; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore()
    }
  }

  if (!nearCamera && bladePath.length > 1) {
    c.save()
    for (let i = 1; i < bladePath.length; i++) {
      const a = bladePath[i - 1], b = bladePath[i]
      const p0 = project(a.hilt), p1 = project(a.tip), p2 = project(b.tip), p3 = project(b.hilt)
      if (!p0 || !p1 || !p2 || !p3) continue
      c.globalAlpha = 0.82 * max(0, 1 - (t - a.t) / 0.13)
      c.beginPath(); c.moveTo(...p0); c.lineTo(...p1); c.lineTo(...p2); c.lineTo(...p3); c.closePath()
      const band = c.createLinearGradient(...p0, ...p1)
      if (slashCombo === 2) { band.addColorStop(0, '#ff268a00'); band.addColorStop(0.5, '#18b4ff78'); band.addColorStop(0.84, '#52ffffcc'); band.addColorStop(1, '#ffffff') }
      else { band.addColorStop(0, '#26adff00'); band.addColorStop(0.53, '#1496ff6c'); band.addColorStop(0.82, '#1adaffbd'); band.addColorStop(1, '#9fffff') }
      c.fillStyle = band; c.fill()
      c.beginPath(); c.moveTo(...p1); c.lineTo(...p2)
      stroke(slashCombo === 2 ? '#ff52a898' : '#34dfff91', h * 0.015); stroke('#eaffff', h * 0.0048)
    }
    c.restore()
  }
  if (!nearCamera && ((slash > 0 && slash < slashDur * 0.84) || (!active && t === 0))) {
    const a = slash > 0 ? slash / slashDur : 1
    const grip = project(sword.localToWorld(V(0, -0.17, 0))), tip = project(sword.localToWorld(V(0, -2.24, 0)))
    if (grip && tip) slashArt(c, h, a, t, grip, tip)
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const a = particles[i], prevP = a.p.clone()
    a.p.addScaledVector(a.v, dt); a.life -= dt
    if (a.kind === 'smoke') a.v.multiplyScalar(Math.exp(-2.2 * dt))
    const q = project(a.p)
    if (q) {
      const alpha = T.MathUtils.clamp(a.life / (a.maxLife || 0.5), 0, 1)
      c.save(); c.globalAlpha = a.kind === 'smoke' ? alpha * 0.55 : alpha
      if (a.kind === 'smoke') {
        const r = (1.4 - alpha) * 15; c.fillStyle = a.c; c.beginPath(); c.arc(q[0], q[1], r, 0, pi * 2); c.fill()
      } else {
        const q0 = project(prevP)
        if (q0 && Math.hypot(q[0] - q0[0], q[1] - q0[1]) > 2) {
          c.strokeStyle = a.c; c.lineWidth = max(1.5, alpha * 5.2); c.lineCap = 'round'
          c.beginPath(); c.moveTo(q0[0], q0[1]); c.lineTo(q[0], q[1]); c.stroke()
        } else { c.fillStyle = a.c; c.fillRect(q[0] - a.life * 7, q[1] - a.life * 7, a.life * 14, a.life * 14) }
      }
      c.restore()
    }
    if (a.life < 0) particles.splice(i, 1)
  }
  for (let i = waves.length - 1; i >= 0; i--) {
    const wv = waves[i]; wv.age += dt; const u = wv.age / wv.duration
    if (u >= 1) { waves.splice(i, 1); continue }
    const q = project(wv.p)
    if (q) {
      const r = wv.maxR * (1 - (1 - u) * (1 - u))
      c.save(); c.globalAlpha = 1 - u; c.beginPath(); c.arc(q[0], q[1], r, 0, pi * 2)
      stroke('#0d1124', (1 - u) * 8 + 2); stroke(wv.c, (1 - u) * 4.5 + 1.5); c.restore()
    }
  }
  for (let i = callouts.length - 1; i >= 0; i--) {
    const co = callouts[i]; co.age += dt; const u = co.age / co.duration
    if (u >= 1) { callouts.splice(i, 1); continue }
    const q = project(co.p)
    if (q) { c.save(); c.globalAlpha = min(1, (1 - u) * 2.2); label(co.text, q[0], q[1] - 26 - u * 38, co.c, co.size || 18); c.restore() }
  }
  if (showVolumes) {
    const width = max(0.8, h / 940)
    if (!nearCamera) {
      drawVolumes(c, project, body, '#5effec', width)
      const edge = bladePath.at(-1), ph = 1 - slash / slashDur
      if (edge && ph >= 0.19 && ph <= 0.78) drawVolumes(c, project, [{ line: new T.Line3(edge.hilt, edge.tip), radius: 0.19 }], '#ffe353', width)
    }
    for (const f of aliveFoes) if (f.o.position.distanceTo(pos) < 75 && project(f.o.position)) drawVolumes(c, project, f.hull, '#ff9963', width)
  }

  // Compass Priority: Active Trial Ring > Active Sky-Arena Foe > User Waypoint / Bounty > World Event > Nearest Relay > Boss
  const chapter = getCurrentChapter(state)
  let navTarget = null
  if (activeTrial && activeTrial.rings[activeTrial.nextIdx]) navTarget = activeTrial.rings[activeTrial.nextIdx].pos.clone()
  else if (activeArena) {
    const nearA = activeArena.squad.filter(f => f.o.visible && f.dying <= 0).sort((a, b) => a.o.position.distanceTo(pos) - b.o.position.distanceTo(pos))[0]
    navTarget = nearA ? nearA.o.position.clone() : V(0, 56, 34)
  }
  else if (state.waypoint) navTarget = V(state.waypoint.x, state.waypoint.y, state.waypoint.z)
  else if (activeEvent) navTarget = V(activeEvent.x, activeEvent.y, activeEvent.z)
  else if (missionPhase === 3 && chapter.relay) {
    const relay = relays.find(r => r.id === chapter.relay)
    const site = SUB_BOSS_SITES.find(sb => sb.id === chapter.subBoss)
    const foe = aliveFoes.find(f => f.subBossId === chapter.subBoss)
    navTarget = relay && !relay.cleared ? relay.o.position.clone() : foe ? foe.o.position.clone()
      : site ? V(site.x, site.y, site.z) : sandbox.motherportPos.clone()
  } else {
    const objectives = missionPhase === 1 ? innerRelays : missionPhase === 2 ? [] : relays
    const uncleared = objectives.filter(r => !r.cleared).sort((a, b) => a.o.position.distanceTo(pos) - b.o.position.distanceTo(pos))[0]
    navTarget = (uncleared ? uncleared.o.position : boss.o.visible ? boss.o.position : sandbox.motherportPos).clone()
  }
  const delta = navTarget.clone().sub(pos), az = delta.lengthSq() < 0.001 ? 0 : Math.atan2(delta.x, -delta.z) + yaw

  // 8-Sector 2D Radar Blips
  const radarRange = stats.radarRange, cy = cos(yaw), sy = sin(yaw), radarBlips = []
  function pushBlip(worldPos, kind, extra = {}) {
    const dx = worldPos.x - pos.x, dz = worldPos.z - pos.z
    const dist = Math.hypot(dx, dz)
    if (dist > radarRange && kind !== 'hub' && kind !== 'boss' && kind !== 'event' && kind !== 'bounty' && kind !== 'trial') return
    const clamped = min(1, dist / radarRange)
    radarBlips.push({ x: (dx * cy - dz * sy) / max(1, dist) * clamped, y: (dx * sy + dz * cy) / max(1, dist) * clamped, kind, ...extra })
  }
  pushBlip(sandbox.motherportPos, 'hub')
  if (activeTrial && activeTrial.rings[activeTrial.nextIdx]) pushBlip(activeTrial.rings[activeTrial.nextIdx].pos, 'trial')
  if (activeBounty) pushBlip(V(activeBounty.def.x, activeBounty.def.y, activeBounty.def.z), 'bounty')
  if (activeEvent) pushBlip(V(activeEvent.x, activeEvent.y, activeEvent.z), 'event')
  for (const r of relays) pushBlip(r.o.position, 'relay', { cleared: r.cleared })
  for (const f of aliveFoes) pushBlip(f.o.position, (f.kind === 'boss' || f.kind === 'titan' || f.kind === 'carrier' || f.subBossId) ? 'boss' : f.kind === 'sniper' ? 'sniper' : f.kind === 'turret' ? 'turret' : 'enemy', { heavy: f.kind === 'heavy' })
  for (const cr of crystals) if (!cr.mined) pushBlip(cr.o.position, 'crystal')
  for (const rv of relicVaults) if (!rv.found) pushBlip(rv.o.position, 'event')
  for (const pk of pickups) if (pk.visible) pushBlip(pk.position, 'pod')

  // Active Regional Sub-Boss / Titan / Carrier / Apex / Final Boss HUD Health Card
  let activeBossInfo = null
  if (active && !activeTrial) {
    for (const br of boostRings) {
      const bd = br.pos.distanceTo(pos)
      if (bd < 260 && br.cd <= 0) {
        const bq = project(br.pos)
        if (bq) label(`◎ 加速环 ${Math.round(bd)} 米`, bq[0], bq[1] - 26, '#3ef8ff', 13)
      }
    }
  }
  const nearBossFoe = aliveFoes
    .filter(f => (f.subBossId || f.kind === 'dreadnought' || f.kind === 'titan' || f.kind === 'carrier' || f.kind === 'cruiser' || f.kind === 'boss') && f.o.position.distanceTo(pos) < (f.kind === 'boss' || f.kind === 'dreadnought' ? 245 : 185))
    .sort((a, b) => a.o.position.distanceTo(pos) - b.o.position.distanceTo(pos))[0]
  if (nearBossFoe && !activeTrial) {
    activeBossInfo = {
      name: nearBossFoe.subBossName || (nearBossFoe.kind === 'boss' ? '大坝守卫' : nearBossFoe.kind === 'dreadnought' ? '重型战舰' : nearBossFoe.kind === 'cruiser' ? '巡洋舰' : nearBossFoe.kind === 'carrier' ? '无人机母舰' : '攻城舰'),
      pct: Math.max(0, nearBossFoe.hp / nearBossFoe.maxHp),
      phase: nearBossFoe.bossPhase || 1,
      isFinal: nearBossFoe.kind === 'boss',
      resOrbs: resonanceOrbs.filter(o => o.owner === nearBossFoe && o.alive).length,
      dpsWindowT: nearBossFoe.dpsWindowT || 0,
    }
  }

  // First active rotating tactical contract for compact HUD display
  let activeContractText = ''
  const firstCt = ensureContracts(state)[0]
  if (firstCt) {
    const def = CONTRACT_POOL.find(t => t.id === firstCt.id)
    if (def) activeContractText = `委托 ${firstCt.prog || 0}/${def.goal} · ${def.zh}`
  }

  // Off-Screen Threat Direction Chevrons (up to 5 closest flankers/bosses within 240m!)
  const offscreenArrows = []
  if (active && !activeTrial) {
    const invCam = cam.matrixWorldInverse
    const tmpLocal = V()
    const cands = aliveFoes
      .map(f => ({ f, d: f.o.position.distanceTo(pos) }))
      .filter(it => it.d < 240)
      .sort((a, b) => a.d - b.d)
    for (const it of cands) {
      if (offscreenArrows.length >= 5) break
      const q = project(it.f.o.position)
      if (q && q[0] > 28 && q[0] < w - 28 && q[1] > 28 && q[1] < h - 28) continue
      tmpLocal.copy(it.f.o.position).applyMatrix4(invCam)
      const ang = Math.atan2(-tmpLocal.y, tmpLocal.x)
      const col = (it.f.kind === 'boss' || it.f.kind === 'titan' || it.f.subBossId) ? '#ffcf33' : it.f.sniperLock > 0 ? '#ff38c8' : '#ff3858'
      offscreenArrows.push({ ang, col })
    }
  }

  const totalNodes = REGIONS.length + relays.length + crystals.length + pickups.length
  const doneNodes = state.discovered.length + state.relaysCleared.length + state.crystalsMined.length + state.cachesOpened.length
  const survey = min(100, Math.round(100 * doneNodes / totalNodes))

  $('score').dataset.pods = pods
  $('score').dataset.rounds = mag
  $('score').dataset.reserve = reserve

  cockpit(c, w, h, {
    hp, maxHp: stats.maxHp, shield, maxShield: stats.maxShield, shieldRegening,
    en, maxEn: stats.maxEn, mag, reserve, loading, reloadTime: stats.reloadTime,
    boost, aim: aimFactor, slash: t === 0 ? 0.54 : slash, speed: Math.round(vel.length() * 3.6), height: Math.round(pos.y), yaw, roll,
    distance: Math.round(delta.length()), bearing: Math.atan2(sin(az), cos(az)), remaining: Math.round(delta.y),
    survey, pods, heat, enemy: aliveFoes.length, muted: sfx.isMuted(), locked: !!target, shotKick,
    region: currentRegion, radioText: radioTimer > 0 && !activeTrial ? radioOverride : '',
    alloy: state.alloy, cores: state.cores, relaysCleared: innerRelays.length - innerRemaining(), relaysTotal: innerRelays.length,
    threatLevel: state.threatLevel, weaponName: stats.weapon.zh, scanCool, nearHub, radarBlips,
    missileCool, missileMax: stats.missileCd, slashCombo, combatMode, activeSlot,
    slot1Label: (WEAPONS[state.primary] || WEAPONS.pulse).zh,
    slot2Label: !state.secondary || state.secondary === 'blade' ? '光刃' : (WEAPONS[state.secondary] || WEAPONS.pulse).zh,
    missionPhase, bossHpPct: boss.o.visible ? Math.max(0, boss.hp / boss.maxHp) : 0, bossAlive: boss.o.visible, bossPhase: boss.bossPhase,
    overdriveCharge, overdriveTime, overdriveMax: stats.overdriveDur, styleScore,
    activeTrial, activeBounty, activeArena, activeWorldEvent: activeEvent, activeChapter: chapter,
    activeBossInfo, wingCool, wingActive: state.wingmanEnabled !== false, orbitalCool,
    frameTag: stats.frame.zh.split('·')[0].trim(), activeContractText,
    weatherLabel: WEATHER_MOODS[activeMoodId]?.zh || '黄昏',
    offscreenArrows, sniperWarning, pilotRank: stats.rank,
    rwrLocking,
    flareCool,
    incomingMissiles: enemyMissiles.filter(em => !em.decoyed).map(em => {
      const q = project(em.o.position)
      return q ? { x: q[0], y: q[1], dist: Math.round(em.o.position.distanceTo(pos)) } : null
    }).filter(Boolean),
    hitMark: hitMark.t > 0 ? hitMark : null,
    damageArcs,
    killFeed,
    activeReloadFail,
    overchargedMag,
    buildArchetype: stats.build?.archetype || '',
    activeBuffs: (() => {
      const b = []
      if (stats.striker2 && strikerStacks > 0) b.push({ label: `突袭 ×${strikerStacks}`, col: '#ff4868' })
      if (roninStepT > 0) b.push({ label: `反击 ${roninStepT.toFixed(1)} 秒`, col: '#c46bff' })
      if (iaidoStacks > 0) b.push({ label: `连斩 ×${iaidoStacks}`, col: '#d072ff' })
      if (paleGhostBuff > 0) b.push({ label: `下一发 +${paleGhostBuff * 40}%`, col: '#ff5296' })
      if (stats.exoticId === 'solaris_crown' && solarisHitCount > 0) b.push({ label: `爆破弹匣 ${solarisHitCount}/6`, col: '#ff9632' })
      if (aegisHeartCd > 0) b.push({ label: `应急护盾 ${Math.ceil(aegisHeartCd)} 秒`, col: '#4cb4ff' })
      return b
    })(),
    gamepadOn: !!padState,
    hackInfo: (() => {
      const r = hackingRelay || relays.find(v => !v.cleared && v.locked && v.o.position.distanceTo(pos) < 34)
      if (!r) return null
      const q = project(r.o.position)
      return q ? { x: q[0], y: q[1], active: hackingRelay === r, prog: r.hackProg || 0 } : null
    })(),
    paintedLocks: eHold ? paintedTargets.map(pt => {
      const p3 = pt.ref?.o ? pt.ref.o.position : null
      const q = p3 ? project(p3) : null
      return q ? { x: q[0], y: q[1] } : null
    }).filter(Boolean) : [],
    execPrompt: (() => {
      const cand = findExecuteCandidate()
      if (!cand) return null
      const q = project(cand.o.position)
      return q ? { x: q[0], y: q[1] } : null
    })(),
    bulletTime: dodgeSlowT,
    cineBars: cineBarActive,
  })
}

let prev = performance.now()
function loop(now) {
  requestAnimationFrame(loop)
  try {
  if (resizeAfter && now >= resizeAfter) { resizeAfter = 0; resize() }
  const rawDt = min(0.052, (now - prev) / 1000); prev = now
  if (operation) { time.value = now / 1000; operation.frame(rawDt, w, h); return }
  // Real-time cinematic & slow-motion timers
  if (launchCineT > 0) {
    launchCineT = max(0, launchCineT - rawDt)
    if (launchCineT <= 0 && killSlowT <= 0 && cineFocusT <= 0) setCineBars(false)
  }
  if (killSlowT > 0) {
    killSlowT = max(0, killSlowT - rawDt)
    if (killSlowT <= 0 && launchCineT <= 0 && cineFocusT <= 0) setCineBars(false)
  }
  if (cineFocusT > 0) {
    cineFocusT = max(0, cineFocusT - rawDt)
    if (cineFocusT <= 0 && launchCineT <= 0 && killSlowT <= 0) setCineBars(false)
  }
  if (dodgeSlowT > 0) dodgeSlowT = max(0, dodgeSlowT - rawDt)
  if (execAnimT > 0) execAnimT = max(0, execAnimT - rawDt)

  const slowFactor = killSlowT > 0 ? 0.24 : dodgeSlowT > 0 ? 0.28 : execAnimT > 0 ? 0.34 : 1.0
  dt = rawDt * slowFactor

  // Smooth post-processing & audio time-warp feedback
  const wantSlow = slowFactor < 0.9 ? 1.0 : 0.0
  slowMo.value += (wantSlow - slowMo.value) * (1 - Math.exp(-10 * rawDt))
  chroma.value = max(0, chroma.value - rawDt * 2.1)
  const spdNorm = T.MathUtils.clamp((vel.length() - 36) / 38, 0, 1)
  const wantSpdFx = (boost || overdriveTime > 0 || launchCineT > 0) ? max(0.35, spdNorm) : spdNorm * 0.25
  speedFx.value += (wantSpdFx - speedFx.value) * (1 - Math.exp(-8 * rawDt))
  sfx.setTimeWarp(slowMo.value)

  // Poll Plug-and-Play Gamepad Controller edge actions every frame!
  padState = gamepad.poll()
  if (padState && launchEl.hidden && !victoryOpen) {
    if (padState.pauseEdge) { if (hangar.isOpen()) hangar.close(); else setPaused(!paused) }
    if (padState.hangarEdge && !paused) { if (hangar.isOpen()) hangar.close(); else openHangar() }
    if (!hangar.isOpen() && !paused && !photoMode) {
      if (Math.abs(padState.moveX) > 0.1 || Math.abs(padState.moveY) > 0.1 || padState.fire) { start(); if (active && !state.tutorialDone) { if (Math.abs(padState.moveX) > 0.1 || Math.abs(padState.moveY) > 0.1) markTutorial('move'); if (padState.fire) markTutorial('fire') } }
      if (padState.swapWeaponEdge) { if (combatMode !== 'gun') setCombatMode('gun'); else cycleGun() }
      if (padState.bladeToggleEdge) setCombatMode(combatMode === 'gun' ? 'blade' : 'gun')
      if (padState.wingmanEdge) { start(); triggerWingmanStrike() }
      if (padState.orbitalEdge) { start(); markTutorial('orbital'); triggerOrbitalStrike() }
      if (padState.overdriveEdge) { start(); triggerOverdrive() }
      if (padState.scanEdge) { start(); triggerScan() }
      if (padState.executeEdge) {
        start()
        if (!tryExecute() && combatMode === 'gun') startReload()
      }
      if (padState.dodgeEdge && roll <= 0) { start(); roll = ROLL; markTutorial('dodge'); if (stats.ronin2) roninStepT = 4.0; sfx.dodge() }
      if (padState.missileHold && !eHold && missileCool <= 0) { eHold = true; eHoldTime = 0; paintedTargets = [] }
      else if (!padState.missileHold && eHold && !keys.KeyE) { eHold = false; markTutorial('missile'); fireMissileSalvo(paintedTargets); paintedTargets = [] }
    }
  }

  if (hangar.guide) {
    ctx.clearRect(0,0,w,h)
    hangar.guide.frame(pipeline,now,rawDt,w,h)
    return
  }
  vfx.decayLight(rawDt)
  if (active && !hangar.isOpen() && !paused && (state.weatherMode === 'auto' || !state.weatherMode)) weatherClock += rawDt
  activeMoodId = getActiveMoodId()
  const thunder = updateAtmosphere(rawDt, activeMoodId)
  if (thunder && !hangar.isOpen() && !paused) { sfx.thunder(); shake = max(shake, 0.28); spawnStormLightning() }
  if (activeMoodId === 'storm' && active && !hangar.isOpen() && !paused) {
    if ((stormBoltT -= rawDt) <= 0) { stormBoltT = 3.2 + rnd() * 4.5; spawnStormLightning() }
  }
  for (let i = stormBolts.length - 1; i >= 0; i--) {
    const sb = stormBolts[i]
    sb.life -= rawDt
    sb.mat.opacity = max(0, sb.life / sb.maxLife)
    if (sb.life <= 0) { scene.remove(sb.line); sb.line.geometry.dispose(); sb.mat.dispose(); stormBolts.splice(i, 1) }
  }
  if (photoMode) {
    ctx.clearRect(0, 0, w, h)
    cam.position.set(
      pos.x + sin(photoYaw) * cos(photoPitch) * photoDist,
      max(1.2, pos.y + 1.2 + sin(photoPitch) * photoDist),
      pos.z + cos(photoYaw) * cos(photoPitch) * photoDist
    )
    cam.lookAt(pos.x, pos.y + 0.8, pos.z)
    sky.position.copy(cam.position)
    nearCamera = false
  } else if (hangar.isOpen()) {
    // Live 3D Mecha Bay Showcase: frame the full hero mecha dead-center in the open right 38% showcase bay!
    ctx.clearRect(0, 0, w, h)
    if (!hangarDrag) hangarYaw += rawDt * 0.28
    const dist = 6.8
    const cx = pos.x + sin(hangarYaw) * dist
    const cz = pos.z + cos(hangarYaw) * dist
    const cy = pos.y + 1.05
    cam.position.set(cx, cy, cz)
    const rightVec = V(cos(hangarYaw), 0, -sin(hangarYaw))
    const lookPt = pos.clone().add(V(0, 0.55, 0)).addScaledVector(rightVec, -3.55)
    cam.lookAt(lookPt)
    sky.position.copy(cam.position)
    arsenal.update(rawDt, 0, stats.reloadTime)
    vfx.update(rawDt, pos, vel)
    nearCamera = false
  } else if (!launchEl.hidden) {
    // Live AAA Title Screen Orbit: frames hovering Hero Mecha + Wingman cleanly in the open right 52% showcase!
    ctx.clearRect(0, 0, w, h)
    titleOrbitT += rawDt
    const tAng = 0.62 + sin(titleOrbitT * 0.24) * 0.36
    const tDist = 7.4
    cam.position.set(pos.x + sin(tAng) * tDist, pos.y + 1.55 + sin(titleOrbitT * 0.4) * 0.28, pos.z + cos(tAng) * tDist)
    const rV = V(cos(tAng), 0, -sin(tAng))
    cam.lookAt(pos.clone().add(V(0, 0.72, 0)).addScaledVector(rV, -2.65))
    sky.position.copy(cam.position)
    time.value = now / 1000
    arsenal.update(rawDt, 0, stats.reloadTime)
    vfx.update(rawDt, pos, vel)
    nearCamera = false
  } else if (!paused) {
    if (!active) dt = 0
    if (active) {
      runTime += rawDt
      if (victoryTimer > 0 && (victoryTimer -= rawDt) <= 0) openVictory()
    }
    t += dt; time.value = now / 1000; step()
  }
  let nearWf = 0
  for (const wf of WATERFALL_POINTS) {
    const wd = pos.distanceTo(wf)
    if (wd < 80) nearWf = max(nearWf, 1 - wd / 80)
  }
  const highIntensity = !!(activeArena || overdriveTime > 0 || foes.some(f => f.o.visible && (f.kind === 'boss' || f.kind === 'titan' || f.subBossId) && f.o.position.distanceTo(pos) < 230))
  sfx.updateEngine(vel.length(), boost, active && !hangar.isOpen(), atmosphere.uRain.value, nearWf, highIntensity)
  illuminate(renderer, scene, cam, rig, water, sky, pipeline.getPreset(), atmosphere.uSunDir.value)
  post.uniforms.ray.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse)
  post.uniforms.eye.value.copy(cam.position)
  rig.visible = !nearCamera
  pipeline.render(scene, cam, now)
  } catch (err) {
    console.error('LOOP_FRAME_ERROR:', err)
  }
}
requestAnimationFrame(loop)
