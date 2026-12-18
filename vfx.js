// Cinema-Grade Pooled 3D Volumetric VFX & Physical Particle Engine
// Features: Zero-hitch pooled volumetric explosions, single-drawcall 512-instance GPU physics particles
// (debris with gravity & water splash bounce, water-skim spray, sparks, casings, valley sun-motes),
// aerodynamic wingtip boost contrails, 3D plasma blade ribbon, railgun beams, and sniper/boss lasers!
import * as T from 'three'
import { dynLight, atmosphere, time } from './ink.js'

const { sin, cos, abs, max, min, PI, random } = Math
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)

const fireballVert = `
uniform float uAge;
uniform float uSeed;
varying vec3 vNorm;
varying vec3 vViewDir;
varying vec3 vSamplePos;
varying float vNoise;

float hash(vec3 p){
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise3(vec3 x){
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm3(vec3 p){
  float a = noise3(p);
  float b = noise3(p * 2.15 + vec3(4.3, 1.7, 2.9));
  return a * 0.65 + b * 0.35;
}

void main(){
  vec3 p = position;
  // Smooth organic billowing cauliflower displacement rolling upward with age!
  vec3 samplePos = p * 2.35 + vec3(uSeed, -uAge * 2.8, uSeed * 0.85);
  float n = fbm3(samplePos);
  vNoise = n;
  vSamplePos = samplePos;
  float disp = (pow(n, 1.25) - 0.30) * (0.58 + uAge * 0.65);
  vec3 displaced = p + normal * disp;
  vec4 wp = modelMatrix * vec4(displaced, 1.0);
  vNorm = normalize(mat3(modelMatrix) * normalize(normal + (n - 0.5) * 0.55));
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

const fireballFrag = `
uniform float uAge;
uniform float uHeatBias;
varying vec3 vNorm;
varying vec3 vViewDir;
varying vec3 vSamplePos;
varying float vNoise;

float hash(vec3 p){
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise3(vec3 x){
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}

void main(){
  // Per-pixel 3D billowing turbulence (silky smooth organic clouds, zero polygon faceting!)
  float nHi = noise3(vSamplePos * 2.25 + vec3(1.7, -uAge * 1.4, 3.1));
  float nFine = noise3(vSamplePos * 4.8 + vec3(4.1, uAge * 0.9, 2.2));
  float turb = vNoise * 0.45 + nHi * 0.37 + nFine * 0.18;
  float erosion = turb - smoothstep(0.34, 1.0, uAge) * 0.86;
  if(erosion < 0.0) discard;

  vec3 N = normalize(vNorm + (vec3(nHi, nFine, turb) - 0.5) * 0.45);
  vec3 V = normalize(vViewDir);
  float ndv = abs(dot(N, V));
  float sunLit = max(0.0, dot(N, normalize(vec3(0.42, 0.86, 0.32))));

  // Realistic Black-Body Thermal Ramp -> Glowing Embers -> Soft Volumetric Charcoal Soot!
  float temp = clamp((1.0 - uAge * 1.32) * 1.20 + (turb - 0.44) * 1.05 + ndv * 0.30 + uHeatBias, 0.0, 1.5);
  vec3 deepSoot = vec3(0.08, 0.085, 0.11);
  vec3 smokeLit = vec3(0.28, 0.25, 0.27);
  vec3 emberRed = vec3(0.96, 0.17, 0.03);
  vec3 fieryOrg = vec3(1.38, 0.56, 0.07);
  vec3 whiteHot = vec3(1.90, 1.72, 1.28);

  vec3 smokeCol = mix(deepSoot, smokeLit, 0.28 + 0.72 * sunLit);
  vec3 col = mix(smokeCol, emberRed, smoothstep(0.25, 0.45, temp));
  col = mix(col, fieryOrg, smoothstep(0.47, 0.73, temp));
  col = mix(col, whiteHot, smoothstep(0.77, 1.08, temp));

  // Pixel-sharp internal incandescent magma fissures glowing inside rolling dark smoke!
  float crack = smoothstep(0.62, 0.78, nHi * 0.6 + nFine * 0.4) * (1.0 - smoothstep(0.20, 0.80, uAge)) * (1.0 - smoothstep(-0.6, -0.15, -uHeatBias));
  col += vec3(1.45, 0.44, 0.05) * crack * 0.68;

  // Soft volumetric edge falloff + warm backlit ember rim (completely eliminates hard sphere borders!)
  float rim = pow(1.0 - ndv, 2.1);
  col += vec3(1.25, 0.54, 0.10) * rim * (1.0 - smoothstep(0.0, 0.48, uAge)) * 0.55;
  float edgeSoft = smoothstep(0.06, 0.38, ndv + (turb - 0.5) * 0.28);
  float alpha = smoothstep(0.0, 0.16, erosion) * edgeSoft * (1.0 - smoothstep(0.74, 1.0, uAge));
  gl_FragColor = vec4(col, alpha);
}
`

const ringVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const ringFrag = `
uniform float uAge;
uniform vec3 uColor;
varying vec2 vUv;
void main(){
  vec2 p = vUv - 0.5;
  float ang = atan(p.y, p.x);
  float r = length(p) * 2.0;
  float jitter = 0.035 * sin(ang * 12.0 + uAge * 10.0) + 0.02 * cos(ang * 21.0);
  float d = abs(r - (0.80 + jitter));
  float band = smoothstep(0.18, 0.015, d);
  float inner = smoothstep(0.06, 0.0, d);
  float fade = (1.0 - uAge) * (1.0 - uAge);
  vec3 col = mix(uColor, vec3(1.5, 1.4, 1.2), inner * 0.65);
  gl_FragColor = vec4(col * (1.45 - uAge * 0.5), band * fade * 0.92);
}
`

export function createVFXSystem(scene) {
  const explosions = []
  const chainQueues = []
  const railBeams = []
  const impactFlares = []
  const muzzleFlashes = []
  const orbitalStrikes = []
  const vortices = []
  const tracerStreaks = []
  const tracerOuterGeo = new T.CylinderGeometry(0.055, 0.13, 1, 6, 1, true)
  tracerOuterGeo.rotateX(PI / 2)
  const tracerCoreGeo = new T.CylinderGeometry(0.018, 0.048, 1, 5, 1, true)
  tracerCoreGeo.rotateX(PI / 2)

  // ============================================================================
  // 0. SINGLE-DRAWCALL GPU 3D STORM RAIN STREAK VOLUME (Zero CPU cost!)
  // ============================================================================
  const rainCount = 900
  const rainPos = new Float32Array(rainCount * 2 * 3)
  const rainSeed = new Float32Array(rainCount * 2)
  for (let i = 0; i < rainCount; i++) {
    const rx = (random() - 0.5) * 95
    const ry = random() * 68
    const rz = (random() - 0.5) * 95
    const sd = random()
    const k = i * 6
    rainPos[k] = rx; rainPos[k + 1] = ry; rainPos[k + 2] = rz
    rainPos[k + 3] = rx - 0.22; rainPos[k + 4] = ry - 2.3; rainPos[k + 5] = rz - 0.16
    rainSeed[i * 2] = sd; rainSeed[i * 2 + 1] = sd
  }
  const rainGeo = new T.BufferGeometry()
  rainGeo.setAttribute('position', new T.BufferAttribute(rainPos, 3))
  rainGeo.setAttribute('aSeed', new T.BufferAttribute(rainSeed, 1))
  const rainMat = new T.ShaderMaterial({
    uniforms: {
      t: time,
      uCenter: { value: V() },
      uRain: atmosphere.uRain,
      uLightning: atmosphere.uLightning,
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      attribute float aSeed;
      uniform float t, uRain;
      uniform vec3 uCenter;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float fall = mod(p.y - t * (52.0 + aSeed * 18.0), 68.0) - 24.0;
        vec3 wp = vec3(uCenter.x + mod(p.x - uCenter.x + 47.5, 95.0) - 47.5, uCenter.y + fall, uCenter.z + mod(p.z - uCenter.z + 47.5, 95.0) - 47.5);
        vAlpha = uRain * (0.28 + 0.32 * aSeed) * smoothstep(-24.0, -14.0, fall) * (1.0 - smoothstep(32.0, 44.0, fall));
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uLightning;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.01) discard;
        vec3 col = mix(vec3(0.58, 0.78, 0.96), vec3(0.95, 0.98, 1.0), uLightning);
        gl_FragColor = vec4(col, vAlpha * (0.65 + 0.35 * uLightning));
      }
    `,
  })
  const rainMesh = new T.LineSegments(rainGeo, rainMat)
  rainMesh.frustumCulled = false
  rainMesh.layers.set(1)
  rainMesh.visible = false
  scene.add(rainMesh)

  // Shared geometries
  const fireSphereGeo = new T.IcosahedronGeometry(1, 3)
  const flashCoreGeo = new T.SphereGeometry(1, 10, 8)
  const spikeGeo = new T.ConeGeometry(0.18, 1, 5)
  spikeGeo.translate(0, 0.5, 0)
  const ringPlaneGeo = new T.PlaneGeometry(2, 2)
  const railBeamGeo = new T.CylinderGeometry(0.16, 0.16, 1, 8, 1, true)
  railBeamGeo.rotateX(PI / 2)
  const railCoreGeo = new T.CylinderGeometry(0.06, 0.06, 1, 6, 1, true)
  railCoreGeo.rotateX(PI / 2)
  const railRingGeo = new T.TorusGeometry(0.85, 0.08, 6, 18)

  // Hypersonic Tapered Ballistic Tracer & Plasma Lance Geometries (ZERO chunky balls!)
  // Local +Z = warhead tip moving forward; tail stretches cleanly behind along -Z!
  const needleCoreGeo = new T.CylinderGeometry(0.016, 0.072, 9.6, 5)
  needleCoreGeo.rotateX(PI / 2); needleCoreGeo.translate(0, 0, -3.8)
  const flechetteTipGeo = new T.ConeGeometry(0.135, 1.35, 4)
  flechetteTipGeo.rotateX(PI / 2); flechetteTipGeo.translate(0, 0, 0.56)
  const collarRingGeo = new T.TorusGeometry(0.36, 0.048, 6, 14)

  // Crossed flat streak-fin planes with smooth nose-to-tail alpha fade shader (razor sharp from every angle!)
  const finPlaneH = new T.PlaneGeometry(0.76, 11.2)
  finPlaneH.rotateX(-PI / 2); finPlaneH.translate(0, 0, -4.6)
  const finPlaneV = new T.PlaneGeometry(0.76, 11.2)
  finPlaneV.rotateX(-PI / 2); finPlaneV.rotateZ(PI / 2); finPlaneV.translate(0, 0, -4.6)
  const muzzleCrossGeo = new T.PlaneGeometry(1.55, 1.55)
  const orbitalBeamGeo = new T.CylinderGeometry(1.0, 1.25, 320, 16, 1, true)
  orbitalBeamGeo.translate(0, 160, 0)
  const orbitalRingGeo = new T.TorusGeometry(1.0, 0.07, 8, 32)
  orbitalRingGeo.rotateX(PI / 2)

  function makeTracerFinMat(headHex, tailHex, opacity = 0.92) {
    return new T.ShaderMaterial({
      uniforms: {
        uHead: { value: new T.Color(headHex) },
        uTail: { value: new T.Color(tailHex) },
        uOp: { value: opacity },
      },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uHead, uTail; uniform float uOp; varying vec2 vUv;
        void main(){
          // vUv.y: 1.0 = nose tip (+Z), 0.0 = trailing tail (-Z)
          float along = vUv.y;
          float width = abs(vUv.x - 0.5) * 2.0;
          float taper = mix(0.22, 1.0, pow(along, 0.55));
          float core = smoothstep(taper, 0.0, width);
          float hotCore = smoothstep(taper * 0.42, 0.0, width) * smoothstep(0.35, 1.0, along);
          float tailFade = smoothstep(0.0, 0.88, along) * smoothstep(1.0, 0.93, along);
          vec3 col = mix(uTail, uHead, pow(along, 1.35)) * (1.25 + hotCore * 1.45);
          float a = core * tailFade * uOp;
          if(a < 0.01) discard;
          gl_FragColor = vec4(col, a);
        }`,
    })
  }

  const matCoreWhite = new T.MeshBasicMaterial({ color: 0xffffff })
  const matCoreAmber = new T.MeshBasicMaterial({ color: 0xfff0b8 })
  const matCoreCrimson = new T.MeshBasicMaterial({ color: 0xffd6e0 })
  const matPulseFin = makeTracerFinMat(0xffffff, 0x1ee8ff, 0.92)
  const matVulcanFin = makeTracerFinMat(0xfff6c2, 0xff7b14, 0.90)
  const matFlakFin = makeTracerFinMat(0xfff0aa, 0xff5a12, 0.94)
  const matRailFin = makeTracerFinMat(0xffffff, 0xff2688, 0.96)
  const matSolarFin = makeTracerFinMat(0xffffff, 0x3ef8ff, 0.96)
  const matSingFin = makeTracerFinMat(0xffffff, 0xb85cff, 0.96)
  const matSolarGold = new T.MeshBasicMaterial({ color: 0xffe472, transparent: true, opacity: 0.88, blending: T.AdditiveBlending, depthWrite: false })
  const matSingViolet = new T.MeshBasicMaterial({ color: 0xc472ff, transparent: true, opacity: 0.90, blending: T.AdditiveBlending, depthWrite: false })
  const matEnemyFin = makeTracerFinMat(0xffd4d8, 0xff1838, 0.90)
  const matSniperFin = makeTracerFinMat(0xffffff, 0xff1ec8, 0.96)
  const matMuzzleStar = new T.ShaderMaterial({
    uniforms: { uCol: { value: new T.Color(0x52ffff) }, uOp: { value: 1.0 } },
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uOp; varying vec2 vUv;
      void main(){
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float star = max(exp(-abs(p.x) * 14.0) * exp(-abs(p.y) * 2.2), exp(-abs(p.y) * 14.0) * exp(-abs(p.x) * 2.2));
        float diag = max(exp(-abs(p.x + p.y) * 12.0) * exp(-abs(p.x - p.y) * 2.8), exp(-abs(p.x - p.y) * 12.0) * exp(-abs(p.x + p.y) * 2.8)) * 0.65;
        float core = exp(-r * 4.5);
        float v = (star + diag + core * 1.1) * smoothstep(1.0, 0.15, r);
        vec3 col = mix(uCol, vec3(1.0), clamp(core * 1.2 + star * 0.5, 0.0, 1.0));
        gl_FragColor = vec4(col * 1.45, v * uOp);
      }`,
  })
  const slashArcOuterGeo = new T.TorusGeometry(2.6, 0.24, 6, 18, PI * 0.82)
  slashArcOuterGeo.rotateZ(-PI * 0.41)
  const slashArcCoreGeo = new T.TorusGeometry(2.65, 0.09, 6, 18, PI * 0.78)
  slashArcCoreGeo.rotateZ(-PI * 0.39)
  const matSlashCyan = new T.MeshBasicMaterial({ color: 0x3ef8ff, transparent: true, opacity: 0.92, blending: T.AdditiveBlending, depthWrite: false })
  const matSlashPink = new T.MeshBasicMaterial({ color: 0xff46b4, transparent: true, opacity: 0.94, blending: T.AdditiveBlending, depthWrite: false })
  const supplyBeamGeo = new T.CylinderGeometry(1.1, 2.2, 220, 12, 1, true)
  const matSupplyBeam = new T.MeshBasicMaterial({ color: 0xffcf44, transparent: true, opacity: 0.24, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
  const supplyCoreGeo = new T.OctahedronGeometry(2.2, 1)
  const matSupplyCore = new T.MeshBasicMaterial({ color: 0xffe068, transparent: true, opacity: 0.92, blending: T.AdditiveBlending, depthWrite: false })

  // ============================================================================
  // 1. PRE-ALLOCATED POOL OF VOLUMETRIC EXPLOSION SHADERS (Zero Mid-Fight Stutter!)
  // ============================================================================
  const plumeMatPool = []
  const ringMatPool = []
  const makePlumeMat = () => new T.ShaderMaterial({
    uniforms: { uAge: { value: 0 }, uSeed: { value: 0 }, uHeatBias: { value: 0 } },
    vertexShader: fireballVert,
    fragmentShader: fireballFrag,
    transparent: true,
    depthWrite: false,
  })
  const makeRingMat = () => new T.ShaderMaterial({
    uniforms: { uAge: { value: 0 }, uColor: { value: new T.Color(0xffb838) } },
    vertexShader: ringVert,
    fragmentShader: ringFrag,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  })
  for (let i = 0; i < 48; i++) plumeMatPool.push(makePlumeMat())
  for (let i = 0; i < 16; i++) ringMatPool.push(makeRingMat())

  const acqPlumeMat = () => plumeMatPool.pop() || makePlumeMat()
  const relPlumeMat = m => { if (plumeMatPool.length < 64) plumeMatPool.push(m); else m.dispose() }
  const acqRingMat = () => ringMatPool.pop() || makeRingMat()
  const relRingMat = m => { if (ringMatPool.length < 24) ringMatPool.push(m); else m.dispose() }

  // ============================================================================
  // 2. SINGLE-DRAWCALL 512-INSTANCE GPU 3D PHYSICS PARTICLE SYSTEM
  //    Handles: Burning Debris (with gravity + water splash bounce!), Brass Casings,
  //    Water Skim Spray, Energy Sparks, and Ambient Golden Sun-Motes!
  // ============================================================================
  const MAX_PARTS = 512
  const pGeo = new T.OctahedronGeometry(0.18, 0)
  const pMat = new T.MeshBasicMaterial({ color: 0xffffff })
  const pMesh = new T.InstancedMesh(pGeo, pMat, MAX_PARTS)
  pMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  pMesh.frustumCulled = false
  pMesh.layers.set(1)
  scene.add(pMesh)

  const physParts = Array.from({ length: MAX_PARTS }, () => ({
    alive: false,
    p: V(),
    v: V(),
    rot: V(),
    spin: V(),
    scale: V(1, 1, 1),
    col: new T.Color(),
    age: 0,
    life: 1,
    grav: 18,
    drag: 0.4,
    waterBounce: false,
  }))
  let pCursor = 0
  const _dummy = new T.Object3D()
  const _zeroMat = new T.Matrix4().makeScale(0, 0, 0)
  for (let i = 0; i < MAX_PARTS; i++) {
    pMesh.setMatrixAt(i, _zeroMat)
    pMesh.setColorAt(i, new T.Color(1, 1, 1))
  }

  function spawnPhys(pos, vel, hex, {
    life = 0.85, sx = 1, sy = 1, sz = 1, grav = 20, drag = 0.35, waterBounce = false, spinAmp = 14,
  } = {}) {
    const slot = physParts[pCursor]
    pCursor = (pCursor + 1) % MAX_PARTS
    slot.alive = true
    slot.p.copy(pos)
    slot.v.copy(vel)
    slot.rot.set(random() * 6.28, random() * 6.28, random() * 6.28)
    slot.spin.set((random() - 0.5) * spinAmp, (random() - 0.5) * spinAmp, (random() - 0.5) * spinAmp)
    slot.scale.set(sx, sy, sz)
    slot.col.setHex(hex)
    slot.age = 0
    slot.life = life
    slot.grav = grav
    slot.drag = drag
    slot.waterBounce = waterBounce
  }

  function spawnDebrisBurst(pos, count = 24, scale = 1) {
    const tmpV = V()
    const cols = [0xfff2b2, 0xff9a24, 0xff4616, 0x1a1e2a, 0x3b4454, 0xffd24a]
    for (let i = 0; i < count; i++) {
      const isSpark = i % 2 === 0
      const spd = (isSpark ? 18 + random() * 38 : 9 + random() * 22) * Math.sqrt(scale)
      tmpV.set(random() - 0.5, random() * 0.85 + 0.12, random() - 0.5).normalize().multiplyScalar(spd)
      spawnPhys(pos, tmpV, isSpark ? cols[i % 3] : cols[3 + (i % 3)], {
        life: (isSpark ? 0.55 + random() * 0.65 : 0.95 + random() * 1.05),
        sx: (isSpark ? 0.38 : 1.75) * scale,
        sy: (isSpark ? 0.38 : 0.48) * scale,
        sz: (isSpark ? 2.65 : 1.25) * scale,
        grav: isSpark ? 14 : 24,
        drag: isSpark ? 0.65 : 0.35,
        waterBounce: true,
        spinAmp: isSpark ? 4 : 24,
      })
    }
  }

  function spawnWaterSplash(pos, count = 10, power = 1) {
    const tmpV = V()
    for (let i = 0; i < count; i++) {
      const ang = random() * PI * 2
      const hSpd = (3 + random() * 8) * power
      tmpV.set(cos(ang) * hSpd, (6 + random() * 11) * power, sin(ang) * hSpd)
      spawnPhys(V(pos.x, max(0.25, pos.y), pos.z), tmpV, i % 2 ? 0xdffeff : 0x58e4f0, {
        life: 0.42 + random() * 0.36,
        sx: 0.9 * power,
        sy: 1.6 * power,
        sz: 0.9 * power,
        grav: 26,
        drag: 1.4,
        waterBounce: false,
        spinAmp: 6,
      })
    }
  }

  function spawnCasing(origin, rightDir, upDir, inheritVel) {
    const v = inheritVel.clone()
      .addScaledVector(rightDir, 5.5 + random() * 3.5)
      .addScaledVector(upDir, 2.8 + random() * 2.5)
    spawnPhys(origin, v, 0xffcf54, {
      life: 0.65, sx: 0.16, sy: 0.16, sz: 0.52, grav: 20, drag: 0.2, waterBounce: false, spinAmp: 26,
    })
  }

  // ============================================================================
  // 3. 3D AERODYNAMIC WINGTIP BOOST CONTRAILS & 3D PLASMA BLADE RIBBON
  // ============================================================================
  function createRibbon(segCount, colorHex, opacity = 0.65) {
    const verts = new Float32Array((segCount + 1) * 2 * 3)
    const uvs = new Float32Array((segCount + 1) * 2 * 2)
    const idx = []
    for (let i = 0; i <= segCount; i++) {
      const u = i / segCount
      uvs[i * 4 + 0] = u; uvs[i * 4 + 1] = 0
      uvs[i * 4 + 2] = u; uvs[i * 4 + 3] = 1
      if (i < segCount) {
        const a = i * 2, b = a + 1, c = a + 2, d = a + 3
        idx.push(a, b, c, b, d, c)
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(verts, 3))
    geo.setAttribute('uv', new T.BufferAttribute(uvs, 2))
    geo.setIndex(idx)
    const mat = new T.ShaderMaterial({
      uniforms: { uCol: { value: new T.Color(colorHex) }, uOpacity: { value: opacity } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uCol; uniform float uOpacity; varying vec2 vUv;
        void main(){
          float fade = (1.0 - vUv.x) * (1.0 - vUv.x) * smoothstep(0.0, 0.08, vUv.x);
          float edge = sin(vUv.y * 3.14159);
          gl_FragColor = vec4(uCol * (1.2 + 0.6 * edge), fade * edge * uOpacity);
        }`,
    })
    const mesh = new T.Mesh(geo, mat)
    mesh.frustumCulled = false
    mesh.layers.set(1)
    scene.add(mesh)
    const history = Array.from({ length: segCount + 1 }, () => [V(), V()])
    return { mesh, geo, mat, history, segCount, active: false }
  }

  const contrailL = createRibbon(16, 0x76ecff, 0.58)
  const contrailR = createRibbon(16, 0x76ecff, 0.58)
  const bladeRibbon = createRibbon(12, 0x3ef8ff, 0.82)

  function pushRibbon(rib, ptA, ptB, show, colHex) {
    if (colHex !== undefined) rib.mat.uniforms.uCol.value.setHex(colHex)
    if (!show) {
      if (rib.active) {
        for (const pair of rib.history) { pair[0].copy(ptA); pair[1].copy(ptA) }
        rib.mesh.visible = false
        rib.active = false
      }
      return
    }
    if (!rib.active) {
      for (const pair of rib.history) { pair[0].copy(ptA); pair[1].copy(ptB) }
      rib.active = true
      rib.mesh.visible = true
    } else {
      for (let i = rib.segCount; i > 0; i--) {
        rib.history[i][0].copy(rib.history[i - 1][0])
        rib.history[i][1].copy(rib.history[i - 1][1])
      }
      rib.history[0][0].copy(ptA)
      rib.history[0][1].copy(ptB)
    }
    const arr = rib.geo.attributes.position.array
    for (let i = 0; i <= rib.segCount; i++) {
      const p0 = rib.history[i][0], p1 = rib.history[i][1]
      const k = i * 6
      arr[k] = p0.x; arr[k + 1] = p0.y; arr[k + 2] = p0.z
      arr[k + 3] = p1.x; arr[k + 4] = p1.y; arr[k + 5] = p1.z
    }
    rib.geo.attributes.position.needsUpdate = true
  }

  const _wL1 = V(), _wL2 = V(), _wR1 = V(), _wR2 = V()
  function updateContrails(hero, show, overdriveActive) {
    const col = overdriveActive ? 0xffc842 : 0x62f2ff
    hero.localToWorld(_wL1.set(-0.74, 0.62, 0.35))
    hero.localToWorld(_wL2.set(-0.74, 0.78, 0.35))
    hero.localToWorld(_wR1.set(0.74, 0.62, 0.35))
    hero.localToWorld(_wR2.set(0.74, 0.78, 0.35))
    pushRibbon(contrailL, _wL1, _wL2, show, col)
    pushRibbon(contrailR, _wR1, _wR2, show, col)
  }

  function updateBladeRibbon(hilt, tip, show, isFinisher = false) {
    pushRibbon(bladeRibbon, hilt, tip, show, isFinisher ? 0xff46a8 : 0x3ef8ff)
  }

  // ============================================================================
  // 4. DYNAMIC COMBAT POINT-LIGHT PULSE (illuminates terrain, water & mech!)
  // ============================================================================
  let lightIntensity = 0
  function triggerLight(pos, hex = 0xffa038, intensity = 1.6) {
    if (intensity >= lightIntensity * 0.7) {
      dynLight.pos.value.copy(pos)
      dynLight.color.value.setHex(hex)
      lightIntensity = max(lightIntensity, intensity)
      dynLight.intensity.value = lightIntensity
    }
  }

  // ============================================================================
  // 5. HYPERSONIC TRACER DARTS, MUZZLE FLASH STARBURSTS & ORBITAL BOMBARDMENT
  // ============================================================================
  function addCrossFins(g, finMat, sx, sy, sz) {
    const f1 = new T.Mesh(finPlaneH, finMat); f1.scale.set(sx, sy, sz); f1.layers.set(1)
    const f2 = new T.Mesh(finPlaneV, finMat); f2.scale.set(sx, sy, sz); f2.layers.set(1)
    g.add(f1, f2)
  }

  function createProjectileMesh(weaponId, bad) {
    const g = new T.Group()
    if (bad === 'sniper') {
      // Razor-thin hypersonic magenta sniper tracer round
      const c = new T.Mesh(needleCoreGeo, matCoreWhite); c.scale.set(0.45, 0.45, 0.72); c.layers.set(1); g.add(c)
      addCrossFins(g, matSniperFin, 0.48, 0.48, 0.72)
    } else if (bad) {
      // Realistic slim supersonic crimson-amber military tracer bullet (zero rocket/ball look!)
      const c = new T.Mesh(needleCoreGeo, matCoreAmber); c.scale.set(0.28, 0.28, 0.36); c.layers.set(1); g.add(c)
      addCrossFins(g, matEnemyFin, 0.26, 0.26, 0.38)
    } else if (weaponId === 'scatter') {
      // Superheated tungsten-amber directional flak flechette blade!
      const tip = new T.Mesh(flechetteTipGeo, matCoreAmber); tip.scale.set(1.05, 0.55, 1.35); tip.layers.set(1); g.add(tip)
      addCrossFins(g, matFlakFin, 0.92, 0.92, 0.58)
    } else if (weaponId === 'railgun') {
      // Hyper-velocity electromagnetic penetrator lance!
      const c = new T.Mesh(needleCoreGeo, matCoreWhite); c.scale.set(1.35, 1.35, 1.75); c.layers.set(1); g.add(c)
      addCrossFins(g, matRailFin, 1.85, 1.85, 1.70)
    } else if (weaponId === 'singularity') {
      // Gravitational Singularity Lance: razor violet-indigo spear + counter-tilted containment rings!
      const tip = new T.Mesh(flechetteTipGeo, matCoreWhite); tip.scale.set(1.9, 1.9, 2.3); tip.layers.set(1); g.add(tip)
      const c = new T.Mesh(needleCoreGeo, matCoreWhite); c.scale.set(1.6, 1.6, 1.5); c.layers.set(1); g.add(c)
      addCrossFins(g, matSingFin, 2.55, 2.55, 1.55)
      for (const [rz, tilt] of [[0.15, 0.45], [-1.7, -0.45]]) {
        const ring = new T.Mesh(collarRingGeo, matSingViolet)
        ring.position.z = rz; ring.rotation.x = tilt; ring.scale.setScalar(rz > 0 ? 1.2 : 1.65); ring.layers.set(1); g.add(ring)
      }
    } else if (weaponId === 'solaris') {
      // Twin-Helix Compressed Positron Spear (zero ball — razor plasma spear + shock collars!)
      const tip = new T.Mesh(flechetteTipGeo, matCoreWhite); tip.scale.set(1.85, 1.85, 2.2); tip.layers.set(1); g.add(tip)
      const c = new T.Mesh(needleCoreGeo, matCoreWhite); c.scale.set(1.55, 1.55, 1.55); c.layers.set(1); g.add(c)
      addCrossFins(g, matSolarFin, 2.45, 2.45, 1.50)
      for (const rz of [0.2, -1.6]) {
        const ring = new T.Mesh(collarRingGeo, matSolarGold)
        ring.position.z = rz; ring.scale.setScalar(rz > 0 ? 1.05 : 1.45); ring.layers.set(1); g.add(ring)
      }
    } else if (weaponId === 'vulcan') {
      // Military hypersonic incendiary tracer needle!
      const c = new T.Mesh(needleCoreGeo, matCoreAmber); c.scale.set(0.68, 0.68, 0.92); c.layers.set(1); g.add(c)
      addCrossFins(g, matVulcanFin, 0.65, 0.65, 0.95)
    } else {
      // Pulse rifle hyper-elongated ionized cyan lance bolt!
      const c = new T.Mesh(needleCoreGeo, matCoreWhite); c.scale.set(0.88, 0.88, 1.02); c.layers.set(1); g.add(c)
      addCrossFins(g, matPulseFin, 1.0, 1.0, 1.02)
    }
    return g
  }

  function spawnMuzzleFlash(origin, dir, weaponId = 'pulse') {
    const colHex = weaponId === 'vulcan' ? 0xffa832 : weaponId === 'scatter' ? 0xff7620 : weaponId === 'railgun' ? 0xff3290 : weaponId === 'singularity' ? 0xb85cff : weaponId === 'solaris' ? 0x62fff4 : 0x42e8ff
    const scale = weaponId === 'railgun' ? 2.1 : weaponId === 'singularity' ? 2.25 : weaponId === 'solaris' ? 2.0 : weaponId === 'scatter' ? 1.55 : weaponId === 'vulcan' ? 0.92 : 1.15
    const root = new T.Group()
    root.position.copy(origin)
    root.lookAt(origin.clone().add(dir))
    const mat = matMuzzleStar.clone()
    mat.uniforms.uCol.value.setHex(colHex)
    const p1 = new T.Mesh(muzzleCrossGeo, mat); p1.rotation.z = random() * PI; p1.layers.set(1)
    const p2 = new T.Mesh(muzzleCrossGeo, mat); p2.rotation.y = PI * 0.5; p2.position.z = 0.55; p2.scale.set(1.25, 0.72, 1); p2.layers.set(1)
    const p3 = new T.Mesh(muzzleCrossGeo, mat); p3.rotation.x = PI * 0.5; p3.position.z = 0.55; p3.scale.set(0.72, 1.25, 1); p3.layers.set(1)
    root.add(p1, p2, p3)
    root.scale.setScalar(scale)
    scene.add(root)
    muzzleFlashes.push({ root, mat, age: 0, dur: weaponId === 'railgun' || weaponId === 'solaris' ? 0.085 : 0.055, baseScale: scale })
  }

  // Instant Dual-Core High-Velocity Ballistic Tracer Streak from Muzzle along Shot Vector (Armored Core / Titanfall feel!)
  function spawnTracerStreak(from, dir, weaponId = 'pulse', maxLen = 84) {
    const colHex = weaponId === 'enemy' ? 0xff4628 : weaponId === 'vulcan' ? 0xffa828 : weaponId === 'scatter' ? 0xff741c : weaponId === 'singularity' ? 0xb85cff : weaponId === 'solaris' ? 0x3ef8ff : 0x26e8ff
    const thick = weaponId === 'enemy' ? 0.52 : weaponId === 'singularity' ? 2.8 : weaponId === 'solaris' ? 2.4 : weaponId === 'scatter' ? 0.92 : weaponId === 'vulcan' ? 0.88 : 1.15
    const len = weaponId === 'enemy' ? min(68, maxLen) : weaponId === 'scatter' ? min(48, maxLen) : weaponId === 'solaris' || weaponId === 'singularity' ? min(98, maxLen) : min(78, maxLen)
    const root = new T.Group()
    const mid = from.clone().addScaledVector(dir, len * 0.52)
    root.position.copy(mid)
    root.lookAt(from.clone().addScaledVector(dir, len + 2))
    const outerMat = new T.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.72, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
    const coreMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.94, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
    const outer = new T.Mesh(tracerOuterGeo, outerMat)
    const core = new T.Mesh(tracerCoreGeo, coreMat)
    outer.scale.set(thick, thick, len); outer.layers.set(1)
    core.scale.set(thick, thick, len); core.layers.set(1)
    root.add(outer, core)
    scene.add(root)
    tracerStreaks.push({ root, outer, core, outerMat, coreMat, age: 0, dur: weaponId === 'solaris' ? 0.22 : weaponId === 'vulcan' ? 0.11 : 0.135, thick })
  }

  // Colossal Sky-to-Ground Orbital Rail-Bombardment Strike ([X] Skyark Carrier Support!)
  function spawnOrbitalStrike(targetPos, onImpact = null) {
    const root = new T.Group()
    root.position.copy(targetPos)
    const lockMat = new T.MeshBasicMaterial({ color: 0x42f4ff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
    const coreMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
    const outerMat = new T.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
    const lockRing1 = new T.Mesh(orbitalRingGeo, lockMat); lockRing1.scale.setScalar(16); lockRing1.layers.set(1)
    const lockRing2 = new T.Mesh(orbitalRingGeo, lockMat); lockRing2.scale.setScalar(9); lockRing2.layers.set(1)
    const guideBeam = new T.Mesh(orbitalBeamGeo, lockMat); guideBeam.scale.set(0.35, 1, 0.35); guideBeam.layers.set(1)
    const coreBeam = new T.Mesh(orbitalBeamGeo, coreMat); coreBeam.scale.set(3.4, 1, 3.4); coreBeam.layers.set(1)
    const outerBeam = new T.Mesh(orbitalBeamGeo, outerMat); outerBeam.scale.set(7.5, 1, 7.5); outerBeam.layers.set(1)
    root.add(lockRing1, lockRing2, guideBeam, coreBeam, outerBeam)
    scene.add(root)
    orbitalStrikes.push({
      root, lockMat, coreMat, outerMat, lockRing1, lockRing2, guideBeam, coreBeam, outerBeam,
      targetPos: targetPos.clone(), onImpact, age: 0, impactAt: 1.05, dur: 2.55, impacted: false,
    })
  }

  // Live 3.2s Gravitational Singularity Black-Hole Vortex (6th Weapon Special!)
  function spawnSingularityVortex(pos, onTick = null, onImplode = null) {
    const root = new T.Group()
    root.position.copy(pos)
    const coreMat = new T.MeshBasicMaterial({ color: 0x090414 })
    const rimMat = new T.MeshBasicMaterial({ color: 0xc266ff, transparent: true, opacity: 0.92, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
    const discMat = new T.MeshBasicMaterial({ color: 0x52f4ff, transparent: true, opacity: 0.78, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
    const core = new T.Mesh(flashCoreGeo, coreMat); core.scale.setScalar(1.85); root.add(core)
    const r1 = new T.Mesh(orbitalRingGeo, rimMat); r1.scale.setScalar(6.5); r1.layers.set(1); root.add(r1)
    const r2 = new T.Mesh(orbitalRingGeo, discMat); r2.scale.setScalar(4.4); r2.rotation.z = 1.05; r2.layers.set(1); root.add(r2)
    const r3 = new T.Mesh(orbitalRingGeo, rimMat); r3.scale.setScalar(9.5); r3.rotation.x = 0.65; r3.layers.set(1); root.add(r3)
    scene.add(root)
    triggerLight(pos, 0xb85cff, 3.0)
    vortices.push({ root, core, r1, r2, r3, coreMat, rimMat, discMat, pos: pos.clone(), onTick, onImplode, age: 0, dur: 3.1, partTimer: 0 })
  }

  // Anti-Missile Thermal Chaff Countermeasure Flares (on Perfect Dodge!)
  function spawnChaffFlares(pos, inheritVel) {
    const tv = V()
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * PI * 2 + random() * 0.4
      tv.set(cos(ang) * (10 + random() * 14), 3 + random() * 9, sin(ang) * (10 + random() * 14))
      if (inheritVel) tv.addScaledVector(inheritVel, 0.25)
      spawnPhys(pos, tv, i % 2 ? 0xfff6c2 : 0xffb838, {
        life: 0.65 + random() * 0.5, sx: 0.65, sy: 0.65, sz: 1.45, grav: 9, drag: 1.8, waterBounce: false, spinAmp: 12,
      })
    }
  }

  function createSlashWaveMesh(isOverdrive = false) {
    const g = new T.Group()
    const outer = new T.Mesh(slashArcOuterGeo, isOverdrive ? matSlashPink : matSlashCyan)
    const core = new T.Mesh(slashArcCoreGeo, matCoreWhite)
    outer.rotation.x = PI * 0.5; core.rotation.x = PI * 0.5
    outer.layers.set(1); core.layers.set(1)
    g.add(outer, core)
    return g
  }

  function createSupplyBeacon(pos) {
    const g = new T.Group()
    g.position.copy(pos)
    const beam = new T.Mesh(supplyBeamGeo, matSupplyBeam)
    beam.position.y = 110; beam.layers.set(1)
    const core = new T.Mesh(supplyCoreGeo, matSupplyCore)
    core.layers.set(1)
    const ring = new T.Mesh(railRingGeo, matSolarGold)
    ring.scale.setScalar(4.2); ring.rotation.x = PI * 0.5; ring.layers.set(1)
    g.add(beam, core, ring)
    scene.add(g)
    return { g, core, ring, dispose() { scene.remove(g) } }
  }

  function spawnRailBeam(from, to, hex = 0xff2c88) {
    const root = new T.Group()
    scene.add(root)
    const dir = to.clone().sub(from)
    const len = max(1, dir.length())
    const mid = from.clone().lerp(to, 0.5)
    triggerLight(from, hex, 1.5)

    const outerMat = new T.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.90, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
    const coreMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
    const outer = new T.Mesh(railBeamGeo, outerMat)
    const core = new T.Mesh(railCoreGeo, coreMat)
    outer.position.copy(mid); outer.lookAt(to); outer.scale.set(2.4, 2.4, len); outer.layers.set(1)
    core.position.copy(mid); core.lookAt(to); core.scale.set(1.8, 1.8, len); core.layers.set(1)
    root.add(outer, core)

    const rings = []
    const ringCount = min(7, max(3, Math.floor(len / 18)))
    for (let i = 0; i < ringCount; i++) {
      const frac = (i + 0.5) / ringCount
      const rm = new T.MeshBasicMaterial({ color: i % 2 ? 0x52ffff : hex, transparent: true, opacity: 0.88, blending: T.AdditiveBlending, depthWrite: false })
      const ring = new T.Mesh(railRingGeo, rm)
      ring.position.lerpVectors(from, to, frac)
      ring.lookAt(to)
      ring.layers.set(1)
      root.add(ring)
      rings.push({ mesh: ring, mat: rm, delay: i * 0.015 })
    }
    railBeams.push({ root, outer, core, outerMat, coreMat, rings, age: 0, dur: 0.36 })
  }

  // Persistent reusable 3D Laser Beam (for Sniper Telegraph Sight & Boss Sweeping Orbital Beam!)
  function createBeamHandle(hex = 0xff1f52, baseRadius = 0.25) {
    const g = new T.Group()
    const oMat = new T.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.78, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
    const cMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
    const outer = new T.Mesh(railBeamGeo, oMat); outer.layers.set(1); g.add(outer)
    const core = new T.Mesh(railCoreGeo, cMat); core.layers.set(1); g.add(core)
    g.visible = false
    scene.add(g)
    const mid = V()
    return {
      group: g,
      set(from, to, widthMul = 1, alpha = 1) {
        const len = max(0.5, from.distanceTo(to))
        mid.lerpVectors(from, to, 0.5)
        g.visible = true
        g.position.copy(mid)
        g.lookAt(to)
        const w = baseRadius * widthMul
        outer.scale.set(w * 6.0, w * 6.0, len)
        core.scale.set(w * 4.2, w * 4.2, len)
        oMat.opacity = 0.78 * alpha
        cMat.opacity = 0.95 * alpha
      },
      hide() { g.visible = false },
      dispose() { oMat.dispose(); cMat.dispose(); scene.remove(g) },
    }
  }

  function spawnImpactFlare(pos, color = 0xffcb48, scale = 1) {
    const mat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false })
    const m = new T.Mesh(flashCoreGeo, mat)
    m.position.copy(pos)
    m.scale.setScalar(0.45 * scale)
    m.layers.set(1)
    scene.add(m)
    impactFlares.push({ m, mat, age: 0, dur: 0.14, scale })
  }

  // ============================================================================
  // 6. CINEMA MULTI-STAGE VOLUMETRIC FIREBALL + DARK SOOT SMOKE + EMBER SHRAPNEL!
  // ============================================================================
  function spawnExplosion(pos, scale = 1) {
    const root = new T.Group()
    root.position.copy(pos)
    scene.add(root)
    triggerLight(pos, 0xff9430, min(3.8, 2.1 * scale))
    spawnDebrisBurst(pos, scale > 1.4 ? 38 : 24, scale)
    if (pos.y < 20) spawnWaterSplash(V(pos.x, 0.25, pos.z), Math.round(16 * scale), min(2.4, scale * 1.25))

    const coreMat = new T.MeshBasicMaterial({ color: 0xfffce8, transparent: true, opacity: 1.0, blending: T.AdditiveBlending, depthWrite: false })
    const core = new T.Mesh(flashCoreGeo, coreMat); core.layers.set(1); root.add(core)

    // Razor incandescent radial blast rays
    const spikes = []
    const spikeMat = new T.MeshBasicMaterial({ color: 0xffd870, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false })
    const spikeCount = scale > 1.4 ? 14 : 9
    for (let i = 0; i < spikeCount; i++) {
      const sp = new T.Mesh(spikeGeo, spikeMat)
      const dir = V(random() - 0.5, random() - 0.5, random() - 0.5).normalize()
      sp.quaternion.setFromUnitVectors(V(0, 1, 0), dir)
      sp.layers.set(1)
      root.add(sp)
      spikes.push({ mesh: sp, maxLen: (6.2 + random() * 6.8) * scale })
    }

    // 3 Layered Shockwave Rings: white condensation ring + blazing amber plasma wave + crimson outer wave!
    const rings = []
    const ringCols = [0xfff6dc, 0xffa828, 0xff4618]
    for (let r = 0; r < 3; r++) {
      const rMat = acqRingMat()
      rMat.uniforms.uAge.value = 0
      rMat.uniforms.uColor.value.setHex(ringCols[r])
      const rMesh = new T.Mesh(ringPlaneGeo, rMat)
      if (r === 0) rMesh.rotation.set(PI * 0.5 + (random() - 0.5) * 0.35, 0, random() * PI)
      else rMesh.rotation.set(random() * PI, random() * PI, random() * PI)
      rMesh.layers.set(1)
      root.add(rMesh)
      rings.push({ mesh: rMesh, mat: rMat, maxR: (r === 0 ? 14.5 : r === 1 ? 11.5 : 18.5) * scale, dur: r === 0 ? 0.30 : r === 1 ? 0.44 : 0.66 })
    }

    // 9-14 Multi-Scale Staggered Plumes: blazing inner fireballs + thick rising dark-charcoal soot smoke!
    const plumes = []
    const fireCount = scale > 1.4 ? 8 : 5
    const smokeCount = scale > 1.4 ? 6 : 4
    for (let i = 0; i < fireCount + smokeCount; i++) {
      const isSmoke = i >= fireCount
      const isCenter = i === 0
      const pMat = acqPlumeMat()
      pMat.uniforms.uAge.value = 0
      pMat.uniforms.uSeed.value = random() * 35.0
      pMat.uniforms.uHeatBias.value = isSmoke ? -0.68 : isCenter ? 0.38 : (random() - 0.25) * 0.32
      const pMesh = new T.Mesh(fireSphereGeo, pMat)
      pMesh.layers.set(1)
      const dir = isCenter ? V(0, 0.25, 0) : V(random() - 0.5, isSmoke ? 0.25 + random() * 0.85 : (random() - 0.25), random() - 0.5).normalize()
      pMesh.position.copy(dir).multiplyScalar((isCenter ? 0.2 : isSmoke ? 1.2 + random() * 2.4 : 0.8 + random() * 1.6) * scale)
      root.add(pMesh)
      plumes.push({
        mesh: pMesh, mat: pMat, isSmoke,
        vel: dir.multiplyScalar((isCenter ? 2.2 : isSmoke ? 4.2 + random() * 5.0 : 6.8 + random() * 6.5) * scale),
        baseR: (isCenter ? 2.8 : isSmoke ? 2.4 + random() * 1.6 : 1.8 + random() * 1.2) * scale,
        delay: isCenter ? 0 : isSmoke ? 0.08 + (i - fireCount) * 0.045 : 0.02 + i * 0.018,
        dur: (isSmoke ? 1.45 + random() * 0.65 : 0.82 + random() * 0.42) * (0.88 + scale * 0.22),
      })
    }

    explosions.push({ root, core, coreMat, spikes, spikeMat, rings, plumes, age: 0, maxDur: 2.35 * (0.85 + scale * 0.22), scale })
  }

  let skimTimer = 0
  let moteTimer = 0
  const _tmpSplash = V()

  function decayLight(rawDt) {
    if (lightIntensity > 0.005) {
      lightIntensity *= Math.exp(-5.4 * rawDt)
      dynLight.intensity.value = lightIntensity
    } else if (dynLight.intensity.value !== 0) {
      dynLight.intensity.value = 0
    }
  }

  function spawnChainExplosion(pos, scale = 1.8, onPop = null) {
    spawnExplosion(pos, scale)
    for (let i = 1; i <= 4; i++) {
      chainQueues.push({
        delay: i * 0.22,
        pos: pos.clone().add(V((random() - 0.5) * 9 * scale, (random() - 0.3) * 6 * scale, (random() - 0.5) * 9 * scale)),
        scale: scale * (i === 4 ? 1.35 : 0.72 + random() * 0.35),
        onPop,
      })
    }
  }

  const _upAxis = new T.Vector3(0, 1, 0)
  const _birdDummy = new T.Object3D()
  let ambientT = 0

  // =========================================================================
  // MACH SONIC BOOM VAPOR CONE (Boost ignition / Catapult / Overdrive)
  // =========================================================================
  const sonicBooms = []
  const coneGeo = new T.ConeGeometry(1.0, 2.2, 24, 1, true)
  const boomHaloGeo = new T.RingGeometry(0.78, 1.0, 28)
  function spawnSonicBoom(pos, dir, scale = 1.0, tint = 0xd8f8ff) {
    const root = new T.Group()
    root.position.copy(pos)
    const d = dir.clone().normalize()
    root.quaternion.setFromUnitVectors(_upAxis, d)
    const cMat = new T.MeshBasicMaterial({
      color: tint, transparent: true, opacity: 0.72,
      side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false,
    })
    const cone = new T.Mesh(coneGeo, cMat)
    cone.position.y = -0.7
    root.add(cone)
    const hMat = new T.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.85,
      side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false,
    })
    const halo = new T.Mesh(boomHaloGeo, hMat)
    halo.rotation.x = Math.PI * 0.5
    root.add(halo)
    scene.add(root)
    sonicBooms.push({ root, cone, cMat, halo, hMat, age: 0, dur: 0.36, scale, dir: d })
  }

  // =========================================================================
  // LIVING WORLD: SOARING CANYON BIRDS + HIGH-ALTITUDE SKY-BARGE AIRSHIPS
  // =========================================================================
  const BIRD_COUNT = 28
  const birdGeo = new T.BufferGeometry()
  birdGeo.setAttribute('position', new T.BufferAttribute(new Float32Array([
    0, 0, 0.55,  -1.35, 0.14, -0.35,  0, 0.04, -0.25,
    0, 0, 0.55,   0, 0.04, -0.25,     1.35, 0.14, -0.35,
  ]), 3))
  birdGeo.computeVertexNormals()
  const birdMat = new T.MeshBasicMaterial({ color: 0x101826, side: T.DoubleSide })
  const birdMesh = new T.InstancedMesh(birdGeo, birdMat, BIRD_COUNT)
  birdMesh.frustumCulled = false
  scene.add(birdMesh)
  const flockCenters = [
    { x: 18, y: 54, z: -28, r: 44, spd: 0.24 },
    { x: -165, y: 66, z: -135, r: 58, spd: -0.19 },
    { x: 195, y: 74, z: -190, r: 62, spd: 0.21 },
  ]
  const birds = []
  for (let i = 0; i < BIRD_COUNT; i++) {
    const fc = flockCenters[i % flockCenters.length]
    birds.push({
      fc,
      phase: (i / BIRD_COUNT) * PI * 2 + random() * 0.8,
      rOff: (random() - 0.5) * 18,
      yOff: (random() - 0.5) * 12,
      flapSpd: 5.5 + random() * 2.5,
      scale: 0.72 + random() * 0.45,
    })
  }

  // Distant automated Sky-Barge aerial freighters cruising across the valley
  const skyBarges = []
  const bargeHullMat = new T.MeshBasicMaterial({ color: 0x1e2c3e })
  const bargeTrimMat = new T.MeshBasicMaterial({ color: 0x3b536b })
  const bargeGlowMat = new T.MeshBasicMaterial({ color: 0x42d7f6 })
  const bargeAmberMat = new T.MeshBasicMaterial({ color: 0xffb84d })
  const bargeSpecs = [
    { cx: 110, cz: -140, rx: 320, rz: 210, y: 128, spd: 0.026, phase: 0.4, scale: 1.15 },
    { cx: -140, cz: -280, rx: 360, rz: 240, y: 148, spd: -0.021, phase: 3.1, scale: 1.35 },
  ]
  for (const sp of bargeSpecs) {
    const g = new T.Group()
    const hull = new T.Mesh(new T.BoxGeometry(22, 4.2, 6.2), bargeHullMat)
    g.add(hull)
    const deck = new T.Mesh(new T.BoxGeometry(15, 2.2, 4.4), bargeTrimMat)
    deck.position.y = 2.6
    g.add(deck)
    for (const s of [-1, 1]) {
      const pod = new T.Mesh(new T.CylinderGeometry(1.1, 1.35, 11, 8), bargeTrimMat)
      pod.rotation.z = Math.PI * 0.5
      pod.position.set(-2, -1.2, s * 4.4)
      g.add(pod)
      const thr = new T.Mesh(new T.SphereGeometry(0.95, 8, 6), bargeGlowMat)
      thr.position.set(-7.8, -1.2, s * 4.4)
      g.add(thr)
    }
    const strobe = new T.Mesh(new T.SphereGeometry(0.85, 8, 6), bargeAmberMat.clone())
    strobe.position.set(10.8, 2.8, 0)
    g.add(strobe)
    g.scale.setScalar(sp.scale)
    scene.add(g)
    skyBarges.push({ g, strobe, sp })
  }

  function update(dt, playerPos = null, playerVel = null) {
    ambientT += dt
    decayLight(dt)

    // Update GPU Storm Rain volume around player
    rainMesh.visible = atmosphere.uRain.value > 0.04
    if (rainMesh.visible && playerPos) rainMat.uniforms.uCenter.value.copy(playerPos)

    // Process staggered Boss/Titan Chain Explosions
    for (let i = chainQueues.length - 1; i >= 0; i--) {
      const q = chainQueues[i]
      q.delay -= dt
      if (q.delay <= 0) {
        spawnExplosion(q.pos, q.scale)
        if (q.onPop) q.onPop(q.pos, q.scale)
        chainQueues.splice(i, 1)
      }
    }

    // Continuous Low-Altitude Water-Skim Hydro-Spray + Golden Sunlit Valley Motes!
    if (playerPos && playerVel && dt > 0) {
      const spd = playerVel.length()
      if (playerPos.y < 6.8 && spd > 16) {
        skimTimer -= dt
        if (skimTimer <= 0) {
          skimTimer = 0.032
          const intensity = (1 - playerPos.y / 6.8) * min(1.5, spd / 32)
          for (const side of [-1, 1]) {
            _tmpSplash.set(playerPos.x + (random() - 0.5) * 2.2, 0.28, playerPos.z + (random() - 0.5) * 2.2)
            spawnPhys(_tmpSplash, V(side * (4 + random() * 5) - playerVel.x * 0.22, 4.5 + random() * 6.5 * intensity, -playerVel.z * 0.22 + (random() - 0.5) * 4), 0xd8fdff, {
              life: 0.35 + random() * 0.25,
              sx: 0.85 * intensity, sy: 1.35 * intensity, sz: 0.85 * intensity,
              grav: 22, drag: 1.5, waterBounce: false, spinAmp: 8,
            })
          }
        }
      }
      // Subtle floating golden canyon pollen/sun-motes around camera
      moteTimer -= dt
      if (moteTimer <= 0) {
        moteTimer = 0.09
        _tmpSplash.set(
          playerPos.x + (random() - 0.5) * 44,
          max(1.8, playerPos.y + (random() - 0.4) * 20),
          playerPos.z + (random() - 0.5) * 44
        )
        spawnPhys(_tmpSplash, V((random() - 0.5) * 1.4, 0.6 + random() * 1.0, (random() - 0.5) * 1.4), 0xffe49c, {
          life: 2.2 + random() * 1.4,
          sx: 0.26, sy: 0.26, sz: 0.26,
          grav: -0.2, drag: 0.2, waterBounce: false, spinAmp: 2,
        })
      }
    }

    // Update GPU Instanced Physics Particles
    let anyDirty = false
    for (let i = 0; i < MAX_PARTS; i++) {
      const pt = physParts[i]
      if (!pt.alive) continue
      anyDirty = true
      pt.age += dt
      if (pt.age >= pt.life) {
        pt.alive = false
        pMesh.setMatrixAt(i, _zeroMat)
        continue
      }
      pt.v.y -= pt.grav * dt
      pt.v.multiplyScalar(Math.exp(-pt.drag * dt))
      pt.p.addScaledVector(pt.v, dt)
      if (pt.p.y <= 0.18 && pt.v.y < 0) {
        if (pt.waterBounce) {
          pt.waterBounce = false
          pt.p.y = 0.2
          pt.v.y = abs(pt.v.y) * 0.32
          pt.v.x *= 0.55; pt.v.z *= 0.55
          spawnWaterSplash(pt.p, 3, 0.65)
        } else {
          pt.alive = false
          pMesh.setMatrixAt(i, _zeroMat)
          continue
        }
      }
      pt.rot.x += pt.spin.x * dt
      pt.rot.y += pt.spin.y * dt
      pt.rot.z += pt.spin.z * dt
      const u = pt.age / pt.life
      const shrink = 1 - u * u
      _dummy.position.copy(pt.p)
      _dummy.rotation.set(pt.rot.x, pt.rot.y, pt.rot.z)
      _dummy.scale.set(pt.scale.x * shrink, pt.scale.y * shrink, pt.scale.z * shrink)
      _dummy.updateMatrix()
      pMesh.setMatrixAt(i, _dummy.matrix)
      pMesh.setColorAt(i, pt.col)
    }
    if (anyDirty) {
      pMesh.instanceMatrix.needsUpdate = true
      if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true
    }

    // Update Volumetric Explosions (return ShaderMaterials to pool!)
    for (let i = explosions.length - 1; i >= 0; i--) {
      const e = explosions[i]
      e.age += dt
      if (e.age >= e.maxDur) {
        e.coreMat.dispose()
        e.spikeMat.dispose()
        for (const r of e.rings) relRingMat(r.mat)
        for (const p of e.plumes) relPlumeMat(p.mat)
        scene.remove(e.root)
        explosions.splice(i, 1)
        continue
      }
      const cU = min(1, e.age / 0.16)
      e.core.visible = cU < 1
      e.core.scale.setScalar((1.6 + cU * 4.2) * e.scale * (1 - cU * 0.65))
      e.coreMat.opacity = max(0, (1 - cU) * (1 - cU))

      const sU = min(1, e.age / 0.22)
      e.spikeMat.opacity = max(0, 1 - sU * 1.15)
      for (const sp of e.spikes) {
        sp.mesh.visible = sU < 1
        const l = sp.maxLen * sin(sU * PI * 0.5)
        const w = (1 - sU * 0.75) * e.scale * 1.1
        sp.mesh.scale.set(w, max(0.01, l), w)
      }

      for (const r of e.rings) {
        const rU = min(1, e.age / r.dur)
        r.mesh.visible = rU < 1
        r.mat.uniforms.uAge.value = rU
        r.mesh.scale.setScalar(r.maxR * (0.14 + 0.86 * (1 - (1 - rU) * (1 - rU))))
      }

      for (const p of e.plumes) {
        const pU = (e.age - p.delay) / p.dur
        if (pU <= 0 || pU >= 1) { p.mesh.visible = false; continue }
        p.mesh.visible = true
        p.mat.uniforms.uAge.value = pU
        p.mesh.position.addScaledVector(p.vel, dt)
        p.vel.multiplyScalar(Math.exp(-3.4 * dt))
        p.vel.y += 3.2 * dt
        const grow = pU < 0.24 ? sin((pU / 0.24) * PI * 0.5) : 1 + (pU - 0.24) * 0.68
        p.mesh.scale.setScalar(p.baseR * grow)
      }
    }

    // Update Railgun Beams
    for (let i = railBeams.length - 1; i >= 0; i--) {
      const b = railBeams[i]
      b.age += dt
      const u = b.age / b.dur
      if (u >= 1) {
        b.outerMat.dispose(); b.coreMat.dispose()
        for (const r of b.rings) r.mat.dispose()
        scene.remove(b.root)
        railBeams.splice(i, 1)
        continue
      }
      const w = max(0.01, (1 - u) * (1 - u))
      b.outer.scale.x = b.outer.scale.y = 2.6 * w
      b.core.scale.x = b.core.scale.y = 1.9 * w
      b.outerMat.opacity = 0.90 * (1 - u)
      b.coreMat.opacity = 0.98 * (1 - u)
      for (const r of b.rings) {
        const ru = max(0, min(1, (b.age - r.delay) / (b.dur - r.delay)))
        r.mesh.scale.setScalar(0.5 + ru * 3.8)
        r.mat.opacity = max(0, 0.88 * (1 - ru))
      }
    }

    // Update Impact Flares
    for (let i = impactFlares.length - 1; i >= 0; i--) {
      const f = impactFlares[i]
      f.age += dt
      const u = f.age / f.dur
      if (u >= 1) {
        f.mat.dispose()
        scene.remove(f.m)
        impactFlares.splice(i, 1)
        continue
      }
      f.m.scale.setScalar((0.5 + u * 2.1) * f.scale)
      f.mat.opacity = (1 - u) * (1 - u)
    }

    // Update Mach Sonic Boom Vapor Cones
    for (let i = sonicBooms.length - 1; i >= 0; i--) {
      const sb = sonicBooms[i]
      sb.age += dt
      const u = sb.age / sb.dur
      if (u >= 1) {
        sb.cMat.dispose(); sb.hMat.dispose()
        scene.remove(sb.root)
        sonicBooms.splice(i, 1)
        continue
      }
      const ease = 1 - (1 - u) * (1 - u)
      const rad = (1.3 + ease * 6.8) * sb.scale
      sb.cone.scale.set(rad, (1.1 + ease * 1.9) * sb.scale, rad)
      sb.halo.scale.setScalar(rad * 1.12)
      sb.root.position.addScaledVector(sb.dir, -dt * 8.5 * sb.scale)
      sb.cMat.opacity = max(0, 0.72 * (1 - u) * (1 - u))
      sb.hMat.opacity = max(0, 0.85 * (1 - u))
    }

    // Update 3D Muzzle Flash Starbursts
    for (let i = muzzleFlashes.length - 1; i >= 0; i--) {
      const mf = muzzleFlashes[i]
      mf.age += dt
      const u = mf.age / mf.dur
      if (u >= 1) {
        mf.mat.dispose(); scene.remove(mf.root); muzzleFlashes.splice(i, 1); continue
      }
      mf.root.scale.setScalar(mf.baseScale * (0.75 + u * 0.55))
      mf.mat.uniforms.uOp.value = (1 - u) * (1 - u)
    }

    // Update Instant Dual-Core Ballistic Tracer Streaks
    for (let i = tracerStreaks.length - 1; i >= 0; i--) {
      const ts = tracerStreaks[i]
      ts.age += dt
      const u = ts.age / ts.dur
      if (u >= 1) { ts.outerMat.dispose(); ts.coreMat.dispose(); scene.remove(ts.root); tracerStreaks.splice(i, 1); continue }
      const w = max(0.05, ts.thick * (1 - u * 0.88))
      ts.outer.scale.x = ts.outer.scale.y = w
      ts.core.scale.x = ts.core.scale.y = w * 0.92
      const fade = (1 - u) * (1 - u)
      ts.outerMat.opacity = 0.72 * fade
      ts.coreMat.opacity = 0.94 * fade
    }

    // Update Sky-to-Ground Orbital Cannon Bombardments
    for (let i = orbitalStrikes.length - 1; i >= 0; i--) {
      const os = orbitalStrikes[i]
      os.age += dt
      if (os.age >= os.dur) {
        os.lockMat.dispose(); os.coreMat.dispose(); os.outerMat.dispose()
        scene.remove(os.root); orbitalStrikes.splice(i, 1); continue
      }
      if (!os.impacted) {
        const u = min(1, os.age / os.impactAt)
        os.lockRing1.scale.setScalar(18 - u * 11)
        os.lockRing2.scale.setScalar(9 + sin(os.age * 24) * 1.4)
        os.lockRing1.rotation.y = os.age * 3.5
        os.guideBeam.scale.set(0.25 + u * 0.65, 1, 0.25 + u * 0.65)
        os.lockMat.opacity = 0.45 + 0.5 * u
        if (os.age >= os.impactAt) {
          os.impacted = true
          os.guideBeam.visible = false
          triggerLight(os.targetPos, 0x52ffff, 4.2)
          spawnChainExplosion(os.targetPos, 2.35)
          if (os.onImpact) os.onImpact(os.targetPos)
        }
      } else {
        const u = min(1, (os.age - os.impactAt) / (os.dur - os.impactAt))
        const w = (1 - u) * (1 - u)
        const pulse = 1 + 0.14 * sin(os.age * 48)
        os.coreBeam.scale.set(max(0.05, 4.2 * w * pulse), 1, max(0.05, 4.2 * w * pulse))
        os.outerBeam.scale.set(max(0.05, 9.8 * (0.35 + 0.65 * w) * pulse), 1, max(0.05, 9.8 * (0.35 + 0.65 * w) * pulse))
        os.coreMat.opacity = 0.98 * w
        os.outerMat.opacity = 0.72 * w
        os.lockRing1.scale.setScalar(8 + u * 44)
        os.lockRing2.scale.setScalar(5 + u * 28)
        os.lockMat.opacity = 0.85 * w
      }
    }

    // Update Live Gravitational Singularity Vortices
    for (let i = vortices.length - 1; i >= 0; i--) {
      const v = vortices[i]
      v.age += dt
      const u = v.age / v.dur
      if (u >= 1) {
        triggerLight(v.pos, 0xd07aff, 4.0)
        spawnExplosion(v.pos, 1.85)
        if (v.onImplode) v.onImplode(v.pos)
        v.coreMat.dispose(); v.rimMat.dispose(); v.discMat.dispose()
        scene.remove(v.root); vortices.splice(i, 1)
        continue
      }
      if (v.onTick) v.onTick(v.pos, dt)
      const pulse = 1 + 0.14 * sin(v.age * 22)
      const grow = u < 0.15 ? u / 0.15 : u > 0.86 ? (1 - u) / 0.14 : 1
      v.core.scale.setScalar(max(0.2, 2.2 * grow * pulse))
      v.r1.rotation.y += dt * 7.2; v.r1.rotation.x += dt * 2.4; v.r1.scale.setScalar(max(0.2, 7.0 * grow * (1 + 0.12 * sin(v.age * 14))))
      v.r2.rotation.y -= dt * 9.5; v.r2.rotation.z += dt * 4.0; v.r2.scale.setScalar(max(0.2, 4.6 * grow))
      v.r3.rotation.y += dt * 4.5; v.r3.scale.setScalar(max(0.2, (11.0 - u * 4.5) * grow))
      v.partTimer -= dt
      if (v.partTimer <= 0) {
        v.partTimer = 0.045
        const ang = random() * PI * 2, rad = 11 + random() * 8
        const sp = V(v.pos.x + cos(ang) * rad, v.pos.y + (random() - 0.5) * 9, v.pos.z + sin(ang) * rad)
        const pull = v.pos.clone().sub(sp).normalize().multiplyScalar(28)
        spawnPhys(sp, pull, random() < 0.65 ? 0xc266ff : 0x52f4ff, {
          life: 0.42, sx: 0.55, sy: 0.55, sz: 2.0, grav: 0, drag: 0.2, waterBounce: false, spinAmp: 8,
        })
      }
    }

    // Update Living World: Canyon Birds & Sky-Barge Freighters
    for (let i = 0; i < BIRD_COUNT; i++) {
      const b = birds[i]
      const ang = b.phase + ambientT * b.fc.spd
      const r = b.fc.r + b.rOff + sin(ambientT * 0.4 + b.phase) * 4
      const bx = b.fc.x + cos(ang) * r
      const bz = b.fc.z + sin(ang) * r
      const by = b.fc.y + b.yOff + sin(ambientT * 0.7 + b.phase) * 3.2
      const dirSign = b.fc.spd >= 0 ? 1 : -1
      const heading = Math.atan2(cos(ang) * dirSign, -sin(ang) * dirSign)
      _birdDummy.position.set(bx, by, bz)
      _birdDummy.rotation.set(
        sin(ambientT * b.flapSpd + b.phase) * 0.18,
        heading,
        -dirSign * 0.28 + sin(ambientT * b.flapSpd + b.phase) * 0.22
      )
      _birdDummy.scale.setScalar(b.scale)
      _birdDummy.updateMatrix()
      birdMesh.setMatrixAt(i, _birdDummy.matrix)
    }
    birdMesh.instanceMatrix.needsUpdate = true

    for (const bg of skyBarges) {
      const a = bg.sp.phase + ambientT * bg.sp.spd
      const nx = bg.sp.cx + cos(a) * bg.sp.rx
      const nz = bg.sp.cz + sin(a) * bg.sp.rz
      const tx = -sin(a) * bg.sp.rx * bg.sp.spd
      const tz = cos(a) * bg.sp.rz * bg.sp.spd
      bg.g.position.set(nx, bg.sp.y + sin(ambientT * 0.35 + bg.sp.phase) * 3.5, nz)
      bg.g.rotation.y = Math.atan2(-tz, tx)
      bg.strobe.visible = ((ambientT * 1.4 + bg.sp.phase) % 1.0) < 0.28
    }
  }

  return {
    createProjectileMesh,
    createSlashWaveMesh,
    createSupplyBeacon,
    spawnMuzzleFlash,
    spawnTracerStreak,
    spawnOrbitalStrike,
    spawnSingularityVortex,
    spawnChaffFlares,
    spawnExplosion,
    spawnChainExplosion,
    spawnSonicBoom,
    spawnRailBeam,
    createBeamHandle,
    spawnCasing,
    spawnImpactFlare,
    spawnWaterSplash,
    spawnDebrisBurst,
    triggerLight,
    decayLight,
    updateContrails,
    updateBladeRibbon,
    update,
  }
}
