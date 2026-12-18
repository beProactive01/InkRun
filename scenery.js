import * as T from 'three'
import { inkSky } from './clouds.js'

const heavens = inkSky()
heavens.wrapS = T.RepeatWrapping
import rockURL from './cliff.jpg?inline'
const cliff = new T.TextureLoader().load(rockURL)
cliff.wrapS = cliff.wrapT = T.MirroredRepeatWrapping
cliff.anisotropy = 8
import brushURL from './brush.webp?inline'
const brush = new T.TextureLoader().load(brushURL)
brush.wrapS = brush.wrapT = T.RepeatWrapping
brush.anisotropy = 8

// Fast planar reflection RT (no per-frame generateMipmaps stall!)
const reflection = new T.WebGLRenderTarget(640, 360, {
  generateMipmaps: false,
  minFilter: T.LinearFilter,
  magFilter: T.LinearFilter,
})
const mirror = new T.PerspectiveCamera()
// Only render Layer 0 (terrain/structures) + Layer 2 (trees) into water reflection — skip grass, VFX & sprays!
mirror.layers.set(0)
mirror.layers.enable(2)

// Crisp 2048x2048 directional shadow map (no wasted mipmap generation!)
const shadow = new T.WebGLRenderTarget(2048, 2048, {
  generateMipmaps: false,
  minFilter: T.NearestFilter,
  magFilter: T.NearestFilter,
  depthTexture: new T.DepthTexture(2048, 2048),
})
const sun = new T.OrthographicCamera(-215, 215, 215, -215, 1, 900)
sun.layers.set(0)
sun.layers.enable(2)
const lightVP = new T.Matrix4()
const depth = new T.MeshDepthMaterial({ side: T.DoubleSide })

export const params = {
  brush: { value: brush },
  bankTex: { value: null },
  heavens: { value: heavens },
  cliff: { value: cliff },
  mirrorTex: { value: reflection.texture },
  lightVP: { value: lightVP },
  shadowTex: { value: shadow.depthTexture },
  reflecting: { value: 0 },
  reflFade: { value: 0 },
}

let anchorX = Infinity, anchorZ = Infinity
let lastSunX = 999, lastSunY = 999
let cachedTrees = null
let reflFrame = 0
const _center = new T.Vector3()
const _angles = new T.Euler()

T.DefaultLoadingManager.onLoad = () => { anchorX = anchorZ = Infinity; cachedTrees = null }

export function invalidateShadowCache() {
  anchorX = anchorZ = Infinity
  cachedTrees = null
}

export function setReflectionQuality(preset) {
  const [rw, rh] = preset === 'ultra' ? [680, 382] : preset === 'perf' ? [448, 252] : [576, 324]
  if (reflection.width !== rw || reflection.height !== rh) {
    reflection.setSize(rw, rh)
  }
}

export function illuminate(renderer, scene, cam, rig, water, sky, preset = 'high', sunDir = null) {
  rig.visible = water.visible = false

  // Re-bake directional shadow map when camera moves > 38m OR sun angle shifts noticeably
  const sx = sunDir ? sunDir.x : 0.691, sy = sunDir ? sunDir.y : 0.386, sz = sunDir ? sunDir.z : -0.611
  const sunMoved = Math.hypot(sx - lastSunX, sy - lastSunY) > 0.08
  if (Math.hypot(cam.position.x - anchorX, cam.position.z - anchorZ) > 38 || sunMoved) {
    anchorX = Math.round(cam.position.x / 16) * 16
    anchorZ = Math.round(cam.position.z / 16) * 16
    lastSunX = sx; lastSunY = sy
    _center.set(anchorX, Math.max(16, Math.min(115, cam.position.y * 0.55)), anchorZ - 26)
    sun.position.set(sx * 375, Math.max(95, sy * 375), sz * 375).add(_center)
    sun.lookAt(_center)
    sun.updateMatrixWorld()
    lightVP.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse)
    sky.visible = false
    scene.overrideMaterial = depth
    if (!cachedTrees) cachedTrees = scene.children.filter(m => m.userData.shadow)
    for (let i = 0; i < cachedTrees.length; i++) cachedTrees[i].material = cachedTrees[i].userData.shadow
    renderer.setRenderTarget(shadow)
    renderer.render(scene, sun)
    for (let i = 0; i < cachedTrees.length; i++) cachedTrees[i].material = cachedTrees[i].userData.day
    scene.overrideMaterial = null
    sky.visible = true
  }

  // Smoothly fade planar reflection out above y=125m where water is far below (saves full scene pass at high alt!)
  const fade = T.MathUtils.smoothstep(cam.position.y, 118, 155)
  params.reflFade.value = fade
  reflFrame++
  // Update planar water reflection every 2nd frame (30-60Hz update on animated rippling water = 100% visually identical, halves scene draw calls!)
  const skipStep = (reflFrame % 2 !== 0)
  if (fade < 0.99 && !skipStep) {
    mirror.fov = cam.fov
    mirror.aspect = cam.aspect
    mirror.near = cam.near
    mirror.far = cam.far
    mirror.projectionMatrix.copy(cam.projectionMatrix)
    mirror.position.set(cam.position.x, -cam.position.y, cam.position.z)
    _angles.setFromQuaternion(cam.quaternion, 'YXZ')
    mirror.rotation.set(-_angles.x, _angles.y, 0, 'YXZ')
    mirror.updateMatrixWorld()
    params.reflecting.value = 1
    renderer.setRenderTarget(reflection)
    renderer.render(scene, mirror)
    params.reflecting.value = 0
  }

  water.position.set(Math.round(cam.position.x * 2) * 0.5, 0, Math.round(cam.position.z * 2) * 0.5)
  water.visible = rig.visible = true
}

let state = 733
const rand = () => ((state = state * 16807 % 2147483647) / 2147483647)
export function spray(scene, x, z, clock) {
  const points = []
  for (let i = 0; i < 160; i++) points.push(x + (rand() - 0.5) * 9.0, rand() * 8.5, z + (rand() - 0.5) * 9.0)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.computeBoundingBox()
  g.computeBoundingSphere()
  const m = new T.ShaderMaterial({
    uniforms: { clock },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `uniform float clock;varying float opacity;
    void main(){vec3 p=position;float u=fract(p.y*.125+clock*.32);p.y=u*7.2;opacity=.20*(1.-u)*smoothstep(0.,.14,u);
    vec4 eye=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(3600./max(1.,-eye.z),2.,180.);gl_Position=projectionMatrix*eye;}`,
    fragmentShader: `varying float opacity;void main(){gl_FragColor=vec4(.85,.96,1.,opacity*(1.-smoothstep(.0,.5,length(gl_PointCoord-.5))));}`,
  })
  const mist = new T.Points(g, m)
  mist.layers.set(1)
  scene.add(mist)
}
