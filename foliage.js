import * as T from 'three'
import forestURL from './forest.webp?inline'
import { params } from './scenery.js'
import { atmosphere } from './ink.js'

const forest = new T.TextureLoader().load(forestURL)
forest.anisotropy = 8

// Top, bottom and lateral bounds within the transparent botanical atlas.
const cells = [
  [62, 1, 255, 319], [335, 1, 611, 319], [638, 2, 959, 319],
  [4, 339, 315, 620], [322, 337, 635, 626], [643, 339, 959, 625],
]

export function foliage(scene, sites, clock, samples) {
  const shader = new T.ShaderMaterial({
    alphaToCoverage: samples > 1,
    uniforms: { map: { value: forest }, clock, ...params, ...atmosphere },
    side: T.DoubleSide,
    vertexShader: `attribute vec4 bounds;attribute float hue;uniform float clock;
    varying vec2 st;varying vec3 p;varying float up,variation;
    void main(){
      up=uv.y;variation=hue;
      st=mix(bounds.xy,bounds.zw,uv);
      p=(instanceMatrix*vec4(position,1.)).xyz;
      p.x+=.057*up*up*sin(clock*1.84+p.z*.33+p.x*.49);
      p.z+=.031*up*sin(clock*2.7+p.x*.81+variation*3.1);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `uniform sampler2D map,shadowTex;uniform float reflecting,uNight,uLightning;uniform mat4 lightVP;
    uniform vec3 uSunDir,uSunCol,uAmbCol,uFogAir,uFogMist;
    varying vec2 st;varying vec3 p;varying float up,variation;
    void main(){
      vec4 tex=texture2D(map,st);
      vec3 viewV=p-cameraPosition;
      float d=length(viewV);
      float cutoff=mix(.48,.28,smoothstep(55.,210.,d));
      float coverage=step(cutoff,tex.a);
      #ifdef ALPHA_TO_COVERAGE
        float width=clamp(.56*fwidth(tex.a),.055,.39);
        if(reflecting<.5)coverage=smoothstep(cutoff-width,cutoff+width,tex.a);
      #endif
      if(coverage<.001)discard;
      float light=1.;
      if(reflecting<.5){
        vec3 sc=(lightVP*vec4(p,1.)).xyz*.5+.5;
        if(max(abs(sc.x-.5),abs(sc.y-.5))<.497)light=1.-.60*step(texture2D(shadowTex,sc.xy).r+.0011,sc.z);
      }
      vec3 leaf=tex.rgb;
      leaf=mix(leaf,floor(leaf*9.+.5)/9.,.24);
      // Richer botanical color depth: cool jade shadow bases -> warm sunlit golden-emerald crowns!
      vec3 base=leaf*mix(vec3(.44,.76,.74),vec3(1.12,.92,.54),variation);
      float high=smoothstep(.34,.72,tex.g)*smoothstep(.20,.88,up);
      float backSun=pow(max(0.,dot(viewV/max(.001,d),normalize(uSunDir))),3.2)*smoothstep(.15,.95,up);
      // Translucent leaf subsurface sunlight scatter (Studio Ghibli / Genshin sunlit canopy!)
      base+=mix(vec3(.52,.92,.36),uSunCol,.58)*light*(high*.24+backSun*.52)*(1.-.62*uNight);
      vec3 litCol=mix(uAmbCol*1.48,uSunCol*1.12+.16+vec3(.45,.6,.9)*uLightning,light);
      vec3 c=base*litCol*(.46+.70*sqrt(up));
      c+=mix(uAmbCol,vec3(.12,.32,.40),.35)*.20*(1.-up);
      float valleyMist=exp(-max(0.,p.y)*.015);
      float haze=1.-exp(-max(0.,d-62.)*(.00054+.00084*valleyMist));
      vec3 air=mix(uFogAir,uFogMist,valleyMist*.86);
      gl_FragColor=vec4(mix(c,air,clamp(haze,0.,.86)),coverage);
    }`,
  })

  const silhouette = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { map: { value: forest }, clock: { value: 0 } },
    vertexShader: shader.vertexShader,
    fragmentShader: `uniform sampler2D map;varying vec2 st;
      void main(){if(texture2D(map,st).a<.48)discard;gl_FragColor=vec4(1.);}`,
  })
  silhouette.allowOverride = false

  let seed = 92
  const random = () => ((seed = seed * 16807 % 2147483647) / 2147483647)
  const o = new T.Object3D()

  // Group foliage into 160m x 160m spatial chunks (~40 chunks total vs 350+ -> 8x fewer draw calls!)
  const chunks = new Map()
  for (const site of sites) {
    const id = Math.floor(site[0] / 160) + '_' + Math.floor(site[2] / 160)
    if (!chunks.has(id)) chunks.set(id, [])
    chunks.get(id).push(site)
  }

  for (const list of chunks.values()) {
    const stems = [], tufts = [], cards = []
    function canopy(x, y, z, size, tone, kind, wide = 1) {
      cards.push([x, y, z, size, kind, tone, wide])
    }
    for (const [x, y, z, s, k] of list) {
      const hue = random()
      if (k === 6) { tufts.push([x, y, z, s]); continue }
      if (k === 7 || (k === 2 && Math.abs(x) < 29 && s > 3.3)) {
        const sign = x > 0 ? -1 : 1
        const limb = (start, end, r) => stems.push([new T.Vector3(...start), new T.Vector3(...end), r])
        const a = [x, y - 0.14 * s, z], b = [x + sign * s * 0.081, y + 0.38 * s, z], d = [x + sign * s * 0.031, y + 0.71 * s, z + 0.052 * s]
        limb(a, b, 0.052 * s); limb(b, d, 0.038 * s)
        for (let j = 0; j < 9; j++) {
          const u = j / 9, angle = j * 2.4 + random() * 0.48, reach = (0.23 + 0.205 * random()) * (1 - 0.45 * u) * s
          const tip = [x + s * 0.11 * sign + reach * Math.cos(angle), y + s * (0.49 + 0.43 * u), z + reach * Math.sin(angle)]
          const node = [b[0] + (tip[0] - b[0]) * 0.55, y + s * (0.391 + 0.41 * u), b[2] + (tip[2] - b[2]) * 0.52]
          limb(u < 0.63 ? b : d, node, 0.022 * s)
          limb(node, tip, 0.014 * s)
          canopy(tip[0], tip[1] - 0.055 * s, tip[2], (0.19 + 0.073 * random()) * s, 0.16 + 0.73 * u, 4, 1.72)
        }
        canopy(d[0], d[1], d[2], s * 0.316, hue, 4, 1.35)
        continue
      }
      if (k === 3 && s > 1.84 && Math.abs(x) < 26) {
        for (let j = 0; j < 3; j++) {
          const a = j * 2.095
          canopy(x + 0.24 * s * Math.sin(a), y - 0.045 * s, z + 0.24 * s * Math.cos(a), s * (0.53 + random() * 0.38), 0.29 + hue * 0.49, j === 0 ? 3 : 4)
        }
      }
      canopy(x, y, z, s, hue, k, k === 0 ? 0.86 : 1)
    }

    branches(scene, stems)
    grasses(scene, tufts, clock, random)

    if (!cards.length) continue
    const geometry = new T.PlaneGeometry(1, 1, 1, 2).translate(0, 0.5, 0)
    const trees = new T.InstancedMesh(geometry, shader, cards.length * 2)
    const uv = [], hueArr = []
    const bbox = new T.Box3()
    const pt = new T.Vector3()

    cards.forEach(([x, y, z, s, k, tone, wide], i) => {
      const [l, t, r, b] = cells[k]
      const ratio = (r - l) / (b - t) * wide
      const sx = s * ratio * (0.85 + 0.27 * random())
      o.position.set(x, y, z)
      o.scale.set(sx, s, 1)
      o.rotation.set(0, random() * Math.PI, (random() - 0.5) * 0.18, 'YXZ')
      pt.set(x - sx * 0.6, y, z - sx * 0.6); bbox.expandByPoint(pt)
      pt.set(x + sx * 0.6, y + s * 1.1, z + sx * 0.6); bbox.expandByPoint(pt)
      for (let j = 0; j < 2; j++) {
        o.rotation.y += Math.PI * 0.5
        o.rotation.x = k === 4 ? (j ? 0.72 : -0.47) : 0
        o.updateMatrix()
        trees.setMatrixAt(i * 2 + j, o.matrix)
        uv.push(l / 960, 1 - b / 640, r / 960, 1 - t / 640)
        hueArr.push(tone)
      }
    })
    geometry.setAttribute('bounds', new T.InstancedBufferAttribute(new Float32Array(uv), 4))
    geometry.setAttribute('hue', new T.InstancedBufferAttribute(new Float32Array(hueArr), 1))
    // Explicit tight world bounding box & sphere enables REAL frustum culling!
    trees.boundingBox = bbox
    trees.boundingSphere = bbox.getBoundingSphere(new T.Sphere())
    trees.layers.set(2)
    trees.userData.shadow = silhouette
    trees.userData.day = shader
    scene.add(trees)
  }
}

const woodGeometry = new T.CylinderGeometry(0.52, 1, 1, 6)
const woodMaterial = new T.ShaderMaterial({
  vertexShader: `varying vec3 bark;void main(){vec3 N=normalize(mat3(instanceMatrix)*normal);float key=dot(N,normalize(vec3(.62,.8,-.46)));bark=mix(vec3(.054,.032,.032),vec3(.32,.21,.126),smoothstep(.1,.58,key));gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec3 bark;void main(){gl_FragColor=vec4(bark,1.);}`,
})

function branches(scene, stems) {
  if (!stems.length) return
  const limbs = new T.InstancedMesh(woodGeometry, woodMaterial, stems.length)
  const o = new T.Object3D(), up = new T.Vector3(0, 1, 0), dir = new T.Vector3()
  const bbox = new T.Box3()
  stems.forEach(([a, b, r], i) => {
    o.position.lerpVectors(a, b, 0.5)
    o.scale.set(r, b.distanceTo(a) + r, r)
    dir.subVectors(b, a).normalize()
    o.quaternion.setFromUnitVectors(up, dir)
    o.updateMatrix()
    limbs.setMatrixAt(i, o.matrix)
    bbox.expandByPoint(a).expandByPoint(b)
  })
  limbs.boundingBox = bbox
  limbs.boundingSphere = bbox.getBoundingSphere(new T.Sphere())
  limbs.layers.set(1)
  scene.add(limbs)
}

let blades
function grasses(scene, tufts, clock, rand) {
  if (!tufts.length) return
  blades ??= new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    uniforms: { ...params, ...atmosphere, clock },
    vertexShader: `varying vec3 rgb;varying vec3 p;uniform float clock;
    void main(){
      p=position;rgb=color;
      p.x+=.075*color.g*color.g*sin(clock*2.85+p.z*1.7+p.x*1.52);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `varying vec3 rgb;varying vec3 p;uniform mat4 lightVP;uniform sampler2D shadowTex;
    uniform vec3 uSunCol,uAmbCol,uFogAir,uFogMist;uniform float uLightning;
    void main(){
      vec3 sc=(lightVP*vec4(p,1.)).xyz*.5+.5;
      float sun=max(abs(sc.x-.5),abs(sc.y-.5))<.492?step(sc.z-.0005,texture2D(shadowTex,sc.xy).r):1.;
      float vm=exp(-max(0.,p.y)*.015);
      float fog=1.-exp(-(.00090+.00120*vm)*max(length(p-cameraPosition)-40.,0.));
      vec3 air=mix(uFogAir,uFogMist,vm);
      vec3 lit=mix(uAmbCol*1.65,uSunCol*1.05+.12+vec3(.4,.55,.85)*uLightning,sun);
      gl_FragColor=vec4(mix(rgb*lit,air,clamp(fog,0.,.86)),.18);
    }`,
  })
  const v = [], c = []
  for (const [x, y, z, h] of tufts) {
    const hue = rand()
    // 14 lush blades per tuft (nearly 2x fewer tris than 27, slightly fuller width for richer look!)
    for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), r = h * rand() * 0.78
      const xx = x + dx * r, zz = z + dz * r, H = h * (0.62 + 0.62 * rand()), size = H * (0.048 + 0.056 * rand())
      v.push(
        xx - dz * size, y - 0.052, zz + dx * size,
        xx + dz * size, y - 0.052, zz - dx * size,
        xx + dx * H * 0.64, y + H, zz + dz * H * 0.64
      )
      const k = rand() * 0.147
      c.push(0.16, 0.18, 0.033, 0.34 + k, 0.37 + k, 0.074, 0.56 + hue * 0.43 + k, 0.69 + hue * 0.16 + k, 0.19 + k)
    }
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geom.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  geom.computeBoundingBox()
  geom.computeBoundingSphere()
  const patch = new T.Mesh(geom, blades)
  patch.layers.set(1)
  scene.add(patch)
}
