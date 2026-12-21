import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { buildEscort } from './forge-escort.js'

const V = (...p) => new T.Vector3(...p)
const { sin, cos, PI } = Math
const turn = 2 * PI
const ink = 0x151426, hull = 0x323248, deck = 0x555168, rim = 0x968a83
const red = 0xc43526, ochre = 0xf8992a, lamp = 0xffef9a, arc = 0x77fdff

const noise = `
float hash(vec2 p){
  vec3 v = fract(p.xyx * vec3(.1031,.11369,.13787));
  v += dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
}
float grain(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
float ash(vec2 p){
  return grain(p)*.55+grain(p*2.35)*.28+grain(p*5.3)*.12+grain(p*13.)*.05;
}
`

// Palette ramps are authored in sRGB. Keep the intermediate framebuffer linear.
const outputColor = `
  gl_FragColor = sRGBTransferEOTF(gl_FragColor);
  #include <colorspace_fragment>
`
const skyColor = `
  vec3 d=normalize(w-cameraPosition);
  float h=max(d.y,0.);
  vec3 sun=normalize(vec3(.36,.32,-1.));
  float ds=distance(d,sun);
  float glow=exp(-ds*3.8);
  vec3 col=mix(vec3(1.,.52,.23),vec3(.67,.19,.32),smoothstep(.06,.49,h));
  col=mix(col,vec3(.115,.087,.24),smoothstep(.28,.88,h));
  col+=glow*vec3(.32,.4,.12);
  vec2 p=d.xz/(h+.055)*vec2(.97,2.7)+vec2(clock*.012,0.);
  float f=ash(p*.83)+.14*grain(p*vec2(.43,4.2))-.08*h;
  vec3 clouds=mix(vec3(.27,.095,.24),vec3(.89,.28,.16),glow);
  clouds=mix(clouds,vec3(1.,.64,.21),1.-smoothstep(.525,.56,f));
  col=mix(col,clouds,smoothstep(.51,.519,f)*smoothstep(.078,.2,ds)*smoothstep(.04,.18,h));
  col+=vec3(.6,.47,.18)*exp(-ds*11.);
  col=mix(col,vec3(1.,.99,.79),1.-smoothstep(.095,.097,ds));
  col+=vec3(.4,.12,.01)*(1.-smoothstep(.001,.002,abs(ds-.11)));
  gl_FragColor=vec4(col,1.);
`

const magma = `
  vec2 p=w.xz*.17;
  vec2 drift=clock*.063*vec2(.72,-.88);
  p+=1.26*vec2(grain(p*.5+drift),grain(p*.66-drift));
  float f=ash(p+drift)*.81+.19*grain(p*.24-drift);
  // Rafts of cooling basalt. The molten seams move faster than the dark crust.
  vec2 q=p*.65+drift*.38, cell=floor(q);
  vec2 mind=vec2(9.);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 off=vec2(float(i),float(j));
    vec2 v=cell+off;
    vec2 dist=off-fract(q)+.2+.6*vec2(hash(v),hash(v+3.511));
    float dd=dot(dist,dist);
    mind=vec2(min(mind.x,dd),min(mind.y,max(dd,mind.x)));
  }
  float vein=1.-smoothstep(.018,.13,mind.y-mind.x);
  f+=.14*vein;
  vec3 hot=mix(vec3(.96,.115,.027),vec3(1.,.84,.24),smoothstep(.48,.78,f));
  vec3 crust=mix(vec3(.105,.058,.129),vec3(.43,.065,.065),smoothstep(.29,.49,f));
  vec3 col=mix(crust,hot,smoothstep(.453,.473,f));
  vec2 dir=normalize(w.xz-cameraPosition.xz);
  float sun=pow(max(0.,dot(dir,normalize(vec2(.36,-1.)))),42.);
  float shore=1.-smoothstep(20.,28.,length(w.xz));
  col+=vec3(.54,.38,.22)*(sun+shore)*smoothstep(.34,.64,f);
  float r=length(w.xz);
  float a=mod(atan(w.x,-w.z)-.11+.3927,.785398)-.3927;
  float contact=min(abs(r-147.),abs(r*sin(a)));
  float basin=min(distance(w.xz,vec2(-71.,48.)),min(distance(w.xz,vec2(-65.,-58.)),distance(w.xz,vec2(67.,-42.))));
  contact=min(contact,min(basin-9.,r-16.));
  col*=.44+.56*smoothstep(1.,11.,contact);
  // The banks break up the otherwise uninterrupted reflection at the wall.
  col+=vec3(.37,.10,.02)*(1.-smoothstep(.5,4.,abs(basin-13.)+f));
  col=mix(col,vec3(.98,.26,.07),smoothstep(110.,340.,distance(cameraPosition,w)));
  gl_FragColor=vec4(col,1.);
`

const lavaFlow = `
  vec2 p=vec2(uv0.x*21.,w.y*.081+clock*2.85);
  p.x+=grain(p*vec2(.48,.78))*.49;
  float u=uv0.x+.034*grain(p*.6);
  float f=.6*grain(p)+.4*grain(vec2(p.x*3.,p.y*.76));
  if(abs(u-.5)>.42+.085*f)discard;
  vec3 col=mix(vec3(1.,.125,.035),vec3(1.,.56,.035),smoothstep(.18,.53,f));
  col=mix(col,vec3(1.,.945,.43),smoothstep(.54,.68,f));
  col+=vec3(.16,.32,.24)*(1.-smoothstep(0.,6.,w.y));
  col=mix(col,vec3(.94,.236,.058),smoothstep(65.,390.,distance(cameraPosition,w))*.64);
  gl_FragColor=vec4(col,1.);
`

// Sunlit edges and stepped reflections retain a hard cel silhouette. Shade the
// undersides with the radiant floor and the spillways, not the overhead sky.
function steel(tint, clock) {
  return new T.ShaderMaterial({
    uniforms: { tint, clock }, vertexColors: true,
    vertexShader: `varying vec3 w, n, paint;
      void main(){
        w=(modelMatrix*vec4(position,1.)).xyz;
        n=mat3(modelMatrix)*normal;
        paint=color;
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader: `varying vec3 w, n, paint;
      uniform vec3 tint; uniform float clock;
      void main(){
        vec3 N=normalize(n), V=normalize(cameraPosition-w);
        vec3 sun=normalize(vec3(.36,.32,-1.));
        float d=distance(w,cameraPosition), r=length(w.xz), y=w.y;
        float a=atan(w.x,-w.z);
        float lit=dot(N,sun), glancing=1.-max(0.,dot(N,V));
        float light=.56+.19*smoothstep(-.16,.02,lit)+.44*smoothstep(.16,.23,lit);
        vec3 sky=vec3(.14,.15,.26)*max(0.,N.y);
        vec3 col=paint*(light+sky)+vec3(.012,.019,.052);
        float sheen=dot(reflect(-V,N),sun);
        col+=vec3(1.,.70,.39)*(.14*smoothstep(.84,.94,sheen)+.21*smoothstep(.965,.98,sheen));
        float rim=smoothstep(.68,.91,glancing)*smoothstep(-.3,.3,lit);
        col+=rim*vec3(.36,.18,.07);

        float heat=1.-smoothstep(-4.,36.,y);
        heat*=max(0.,.33-N.y)*(.96+.04*sin(clock*2.+w.x*.23+w.z*.1));
        float gate=r*sin(mod(a,.523599)-.261799);
        float pour=1.-smoothstep(10.,39.,length(vec2(gate,r-175.)));
        heat+=pour*(1.-smoothstep(46.,81.,y))*(.7-.3*N.y);
        col+=vec3(.68,.188,.035)*heat;
        if(r<27.){
          float facing=1.-smoothstep(-.57,.56,dot(N.xz,w.xz/max(r,.001)));
          float bore=1.-smoothstep(7.,18.,length(vec2(y-33.,r-8.)));
          float seat=min(abs(y-25.),abs(y-40.));
          col*=.65+.35*smoothstep(.83,2.1,seat);
          col+=tint*bore*(.18+.74*facing);
          col*=.74+.26*smoothstep(1.,4.,abs(y-13.));
        } else if(r<147. && y<10.3){
          float axle=r*sin(mod(a-.11+.392699,.785398)-.392699);
          col*=.62+.38*smoothstep(.5,2.7,abs(4.9-abs(axle)));
        }
        if(paint.r>1.) col=paint-vec3(2.,0.,0.);
        float haze=1.-exp(-.0000046*d*d);
        vec3 fog=mix(vec3(.99,.31,.12),vec3(.66,.24,.36),smoothstep(0.,115.,y));
        fog+=vec3(.56,.26,.08)*pow(max(0.,dot(-V,sun)),8.);
        col=mix(col,fog,haze);
        gl_FragColor=vec4(col,1.);
        ${outputColor}
      }`,
  })
}

// Batch in world space, with shared lighting for static and moving parts.
function workshop() {
  const batches = new Map()
  const boxGeo = new T.BoxGeometry()
  const drums = new Map()
  const origin = new T.Matrix4(), local = new T.Matrix4(), m = new T.Matrix4()
  const p = V(), color = new T.Color()
  const up = V(0, 1, 0)
  let batch
  function use(parent, angle = 0, radius = 0) {
    if (!batches.has(parent)) batches.set(parent, { points: [], colors: [] })
    batch = batches.get(parent)
    origin.makeRotationY(-angle).setPosition(sin(angle) * radius, 0, -cos(angle) * radius)
  }
  function stamp(g, c, point, scale, q) {
    local.compose(point, q, scale)
    m.multiplyMatrices(origin, local)
    color.setHex(c, T.LinearSRGBColorSpace)
    if (c === lamp || c === arc) color.r += 2
    const { position } = g.attributes
    for (let i = 0; i < g.index.count; i++) {
      const j = g.index.getX(i)
      p.fromBufferAttribute(position, j).applyMatrix4(m)
      batch.points.push(p.x, p.y, p.z)
      batch.colors.push(color.r, color.g, color.b)
    }
  }
  function box(c, x, y, z, w, h, d, roll = 0, pitch = 0, yaw = 0) {
    stamp(boxGeo, c, V(x, y, z), V(w, h, d), new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, roll)))
  }
  function drum(c, x, y, z, r, h, sides = 16, taper = 1) {
    const key = sides + '/' + taper
    if (!drums.has(key)) drums.set(key, new T.CylinderGeometry(taper, 1, 1, sides))
    stamp(drums.get(key), c, V(x, y, z), V(r, h, r), new T.Quaternion())
  }
  function beam(c, from, to, w, depth = w) {
    const a = V(...from), b = V(...to), dir = b.clone().sub(a)
    stamp(boxGeo, c, a.lerp(b, .5), V(w, dir.length(), depth), new T.Quaternion().setFromUnitVectors(up, dir.normalize()))
  }
  function pipe(c, path, radius) {
    const curve = new T.CatmullRomCurve3(path.map(p => V(...p)))
    stamp(new T.TubeGeometry(curve, path.length * 2, radius, 7, false), c, V(), V(1, 1, 1), new T.Quaternion())
  }
  function finish(material) {
    for (const [parent, { points, colors }] of batches) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      g.computeVertexNormals()
      parent.add(new T.Mesh(g, material))
    }
  }
  return { use, box, drum, beam, pipe, stamp, finish }
}

// The shutdown reel runs on its own clock, including after a checkpoint retry.
function evacuation(scene, material) {
  const root = new T.Group(), pod = new T.Group()
  scene.add(root)
  const { use, box, drum, finish } = workshop()
  use(pod)
  drum(ink, 0, 0, 0, 3.4, 8, 10)
  drum(0xe7e3d6, 0, .35, 0, 3.57, 6.2, 10)
  drum(red, 0, 2.6, 0, 3.64, 1.3, 10)
  drum(ink, 0, 4, 0, 3.51, 1.3, 10, .84)
  drum(arc, 0, 4, 0, 3.42, .66, 10, .93)
  drum(0xfff3cf, 0, 5.7, 0, 3, 2.4, 10, .34)
  drum(ochre, 0, 6.98, 0, 1.2, .4, 10)
  drum(ochre, 0, -3.06, 0, 3.76, .92, 10)
  drum(ink, 0, -4.34, 0, 2.15, 1.35, 10, .7)
  drum(deck, 0, -2.54, 0, 3.68, .38, 10)
  drum(rim, 0, 4.63, 0, 3.24, .26, 10)
  for (const side of [-1, 1]) {
    box(ink, 3.6 * side, -1, 0, 1.5, 6.5, 2.6)
    box(red, 4.25 * side, -1.4, 0, 1.1, 6.7, 2.9, side * .19)
    box(arc, 4.8 * side, -3, 0, .5, 1.5, 1.4)
    box(ink, 0, .14, side * 3.6, 2.35, 4.14, .3)
    box(rim, 0, .14, side * 3.78, 1.96, 3.86, .1)
    box(hull, 0, .14, side * 3.86, 1.72, 3.62, .1)
    box(arc, 0, .78, side * 3.94, 1.36, 1.81, .1)
    box(ochre, .34, -.76, side * 3.95, .67, .24, .15)
    for (const y of [-1.06, 1.48]) box(ink, -1.08, y, side * 3.78, .45, .35, .24)
  }
  finish(material)
  const time = { value: 0 }
  const pulse = new T.ShaderMaterial({
    uniforms: { time }, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `varying vec3 p;
      void main(){
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `varying vec3 p; uniform float time;
      void main(){
        float a=atan(p.x,p.z), y=p.y;
        float wave=sin(8.*a+.35*y-time*6.);
        float band=abs(fract(y*.086-time*.87+.14*wave)-.5);
        float edge=1.-smoothstep(.018,.05,band);
        float strength=(1.-smoothstep(0.,8.,y-time*40.))*(1.-smoothstep(44.,61.,y));
        gl_FragColor=vec4(mix(vec3(.02,.52,1.),vec3(.72,1.,1.),edge),
          strength*(.1+edge*.84+.09*wave)*(1.-smoothstep(1.9,4.6,time)));
        ${outputColor}
      }`,
  })
  root.add(new T.Mesh(new T.CylinderGeometry(18, 22, 62, 64, 1, true).translate(0, 31, 0), pulse))
  const glow = new T.MeshBasicMaterial({ color: 0x77fcff })
  const hatch = new T.Mesh(new T.RingGeometry(4.8, 5.36, 32).rotateX(-PI / 2), glow)
  const line = new T.Mesh(new T.BoxGeometry(1.1, .22, 29).translate(0, 0, -14.5), glow)
  const jet = new T.Mesh(new T.CylinderGeometry(1.92, .06, 1, 14, 1, true).translate(0, -.5, 0),
    new T.ShaderMaterial({
      uniforms: { time }, transparent: true, depthWrite: false,
      vertexShader: `varying float v;
        void main(){
          v=uv.y;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `varying float v; uniform float time;
        void main(){
          float pulse=.14*pow(.5+.5*cos(v*29.+time*24.),3.);
          gl_FragColor=vec4(mix(vec3(.02,.47,1.),vec3(.87,1.,1.),min(1.,v*v+pulse)),smoothstep(.02,.68,v));
          ${outputColor}
        }`,
    }))
  const launches = [4.15, 3.28, 2.14, 2.28, 2.02, 3.22, 4.05, 4.42].map((launch, i) => {
    const dock = new T.Group(), lift = pod.clone(), engine = jet.clone()
    const ring = hatch.clone(), cable = line.clone()
    dock.rotation.y = -.11 - i * turn / 8
    cable.position.set(0, 10.32, -19)
    ring.position.set(0, 10.56, -48)
    engine.position.y = -5
    lift.add(engine)
    dock.add(lift, ring, cable)
    root.add(dock)
    return { launch, lift, engine, ring, cable }
  })
  return progress => {
    root.visible = progress >= 0
    if (!root.visible) return
    const t = time.value = 7.2 * progress
    for (const { launch, lift, engine, ring, cable } of launches) {
      const delta = t - launch
      const powered = Math.max(0, delta)
      const travel = 8.6 * powered * powered
      cable.scale.z = T.MathUtils.smoothstep(t, .25, .96)
      ring.visible = t > .88
      ring.scale.setScalar(1 + .045 * sin(t * 11))
      lift.visible = delta > -1.25
      lift.position.set(0, 3 + 14 * T.MathUtils.smoothstep(delta, -1.25, -.19) + travel, -48 - travel * .13)
      lift.rotation.x = -.13 * T.MathUtils.smoothstep(delta, -.18, .38)
      engine.visible = delta > -.2
      engine.scale.y = Math.min(47, travel + 1.68) * (.96 + .04 * sin(delta * 49))
    }
  }
}

export function buildForge(scene) {
  const solids = new T.Group(), detail = new T.Group(), far = new T.Group()
  const rotor = new T.Group(), crown = new T.Group()
  scene.add(solids, detail, far, rotor, crown)
  scene.background = new T.Color(0xff7139)
  scene.fog = new T.FogExp2(0xd85c45, .00268)
  const key = new T.DirectionalLight(0xffcc84, 2.2)
  key.position.set(64, 90, -170)
  scene.add(key, new T.HemisphereLight(0xffdfd7, 0xff5e29, 1.52))
  let seed = 3461
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const kit = workshop()
  const { use, box, drum, beam, pipe, finish } = kit
  const clock = { value: 0 }
  const shade = (fragment, side = T.DoubleSide) => new T.ShaderMaterial({
    uniforms: { clock }, side,
    vertexShader: `varying vec3 w; varying vec2 uv0;
      void main(){
        w=(modelMatrix*vec4(position,1.)).xyz;
        uv0=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
        ${fragment === skyColor ? 'gl_Position.z=gl_Position.w;' : ''}
      }`,
    fragmentShader: `uniform float clock; varying vec3 w; varying vec2 uv0;
      ${noise}
      void main(){${fragment}${outputColor}}`,
  })
  const sky = new T.Mesh(new T.SphereGeometry(800, 32, 20), shade(skyColor, T.BackSide))
  sky.material.depthWrite = false
  sky.renderOrder = -2
  const floor = new T.Mesh(new T.CircleGeometry(425, 72), shade(magma))
  floor.rotation.x = -PI / 2
  scene.add(sky, floor)

  // Two offset mountain skylines, with broken hexagonal basalt along the inner caldera.
  for (let i = 0; i < 154; i++) {
    const a = i * 2.39996, distant = i % 2
    const r = 257 + random() * 27 + distant * 119
    const h = (70 + random() * 84 + 29 * sin(a * 5) + distant * 55) * (1 - .58 * Math.max(0, cos(a - .52)) ** 16)
    use(far, a, r)
    drum(distant ? 0x622638 : 0x312037, 0, h * .5 - 13, 0, 45 + random() * 38, h + 27, 6, .04 + random() * .35)
    if (distant) continue
    for (let j = 0; j < 6; j++) {
      const b = h * (.25 + random() * .56)
      drum(j % 3 ? 0x21182b : 0x412630, random() * 40 - 20, b / 2 - 5, 30 + random() * 25, 6 + random() * 10, b + 8, 6, .48 + random() * .52)
    }
  }
  // Ingot wall, supply tracks and alternating pour gates.
  const stream = shade(lavaFlow)
  const falls = []
  const streamPlane = new T.PlaneGeometry(1, 1, 1, 20)
  const lip = streamPlane.attributes.position
  for (let i = 0; i < lip.count; i++) {
    const v = .5 - lip.getY(i)
    lip.setZ(i, 5 * (Math.sqrt(v) - v))
    lip.setX(i, lip.getX(i) * (1 + .24 * v * v))
  }
  for (let i = 0; i < 48; i++) {
    const a = turn * i / 48
    use(solids, a, 155)
    box(ink, 0, 5, 0, 21, 14, 16)
    box(deck, 0, 13, 0, 21.2, 2, 19)
    use(detail, a, 155)
    box(red, 0, 10, 8.5, 20.1, 2, .85)
    box(lamp, 0, 9.1, 9, 16, .35, .4)
    box(ink, 0, 14.6, -7, 21, .8, 1)
    // Drain grates sit below the promenade rather than above the flight path.
    box(ink, 0, 4.8, 8.1, 14.2, 6.7, .5)
    for (let j = -1; j <= 1; j++) box(hull, 0, 4.9 + 1.85 * j, 8.6, 13.7, 1.3, .65, 0, -.23)
    for (const x of [-4.1, 4.1]) box(deck, x, 5.1, 9, .75, 7, .8)
    for (const s of [-1, 1]) {
      box(hull, s * 8.9, 7, 9.6, 2.3, 12.6, 3.5)
      box(rim, s * 8.9, 11, 11.4, 2.1, 3, .32)
      box(ochre, s * 8.9, 6.5, 11.1, 1.55, 4.4, .56)
      box(lamp, s * 8.9, 14.2, 9, 1.4, .4, 2.7)
      box(ink, 0, 14.06, s * 5, 21, .2, .85)
      box(ochre, 0, 14.17, s * 5, 20.7, .05, .31)
    }
    if (i % 4 === 2) {
      const h = 53 + random() * 36
      use(far, a, 194)
      box(ink, 0, h / 2 - 2, -5, 36, h + 6, 18)
      // Spillway roller, drive houses, the control gallery and its crosswalk.
      box(hull, 0, h + 4.4, 2, 23, 9, 11)
      box(ink, 0, h + 6, 8, 22, 3.2, 1.8)
      for (let j = -2; j <= 2; j++) box(lamp, j * 4.1, h + 6.1, 9, 3.17, 1.45, .6)
      box(deck, 0, h + 9.3, 3, 27, 1.5, 15)
      box(ink, 0, h + 3, 10, 32, 1.45, 5)
      box(ochre, 0, h + 3.2, 12.7, 32, .68, .6)
      for (const s of [-1, 1]) {
        box(hull, 15 * s, h / 2, 5, 6, h + 14, 18)
        box(red, 15 * s, h - 7, 15, 5, 19, 2)
        box(ochre, 15 * s, h + 7.2, 5, 7, .8, 18)
        box(lamp, 15 * s, h + .5, 16.2, 3, .8, .5)
        drum(ink, 15 * s, h + 9, 6, 2.8, 4, 8)
        drum(ochre, 15 * s, h + 11, 6, 2.9, .75, 8)
        box(ink, 15 * s, h - 7, 16.3, 2.1, 11, 1.4)
        box(rim, 15 * s, h - 7, 17.2, 1.1, 10, .5)
        beam(red, [15 * s, h - 20, 11], [15 * s, h - 1, 24], 2.3)
        box(ink, 15 * s, h - 1, 20, 3, 2.4, 12)
        box(ochre, 15 * s, h, 20, 3.4, .7, 12.4)
      }
      box(rim, 0, h, 9, 27, 2, 15)
      const sheet = streamPlane.clone().scale(25, h * 1.045, 1)
      sheet.rotateX(-.18).rotateY(-a).translate(sin(a) * 171, h / 2, -cos(a) * 171)
      falls.push(sheet)
    } else if (i % 4 === 0) {
      const h = 38 + random() * 41
      use(far, a, 187)
      // Boiler plinth, intake grille, return manifolds and shared service bridge.
      box(hull, 0, 14, .6, 37, 34, 22)
      box(ink, 0, 24.8, 12, 25, 11.8, 2)
      for (let j = 0; j < 4; j++) box(deck, 0, 21 + j * 2.25, 13.6, 24, 1.32, 1.8, 0, -.32)
      box(ink, 0, 31.4, .8, 38, 2.4, 27)
      box(ochre, 0, 31.6, 14.5, 36, .82, .8)
      for (const s of [-1, 1]) {
        pipe(deck, [[s*8.6, 42, 3], [s*9, 42, 7], [s*13.7, 42, 10], [s*15, 40, 10], [s*15, 31, 10]], 1.29)
        drum(ochre, s*15, 37, 10, 1.51, 1.2, 8)
        box(red, s*15, 22, 13, 4.55, 16, 6)
        box(ink, s*15, 24, 16, 2.8, 10, 1)
        box(lamp, s*15, 24, 16.6, .76, 8.5, .3)
        beam(hull, [s*15, 17, 3], [s*37, 33, 2], 2.4)
        box(deck, s*28, 33, 2, 24, 2.6, 7)
        box(ink, s*28, 34.4, 5.5, 24, 1.3, 1)
        box(ochre, s*28, 35.8, 5.6, 24, .55, .65)
      }
      for (let j = -1; j <= 1; j++) {
        const v = h + random() * 22
        drum(hull, j * 9, v * .5, 0, 4.1, v, 10)
        drum(red, j * 9, v - 5, 0, 4.2, 6, 10)
        drum(ink, j * 9, v, 0, 4.7, 2.2, 10)
        drum(lamp, j * 9, v + 1, 0, 3.8, .36)
        drum(ink, j * 9, v - 9.5, 0, 4.45, 1.9, 10)
        drum(ochre, j * 9, v - 8.2, 0, 4.52, .48, 10)
        if (v > 40) box(deck, j * 9, (v + 24) / 2, 4.23, 1.75, v - 40, 1.3)
        for (let y = 34; y < v - 10; y += 9) drum(deck, j * 9, y, 0, 4.45, 1, 10)
      }
    }
  }
  scene.add(new T.Mesh(mergeGeometries(falls), stream))
  // Eight spokes double as cooling channels. The three pump beds are low and clear.
  const beds = [[-71, 48], [-65, -58], [67, -42]]
  for (let i = 0; i < 8; i++) {
    const a = turn * i / 8 + .11
    use(solids, a, 0)
    box(hull, 0, 7, -83, 10, 4, 133)
    box(deck, 0, 9.4, -83, 12.6, 1.2, 133)
    for (let j = 0; j < 5; j++) {
      const z = -30 - j * 25
      drum(ink, 0, 2, z, 4.2, 8, 8)
    }
    use(detail, a, 0)
    for (const s of [-1, 1]) {
      box(ink, s * 5, 10, -83, 1.8, .4, 132)
      box(ochre, s * 4.2, 10.22, -83, .19, .07, 130)
      box(red, s * 5.3, 7.3, -83, .8, 2.4, 132)
      box(lamp, s * 5.7, 7, -83, .15, .37, 132)
      for (let j = 0; j < 16; j++) {
        const z = -20 - 8 * j
        box(rim, s * 5.1, 10.8, z, 1.6, 1.8, 2.4)
        box(ink, s * 5.1, 11.7, z, 1.8, .45, 2.5)
        box(lamp, s * 5.1, 12.0, z, .65, .2, 1.35)
        box(ochre, s * 5.1, 10.24, z - 3.6, 1.5, .12, 1.9, 0, 0, -.38)
        box(hull, s * 1.9, 10.04, z, 3.7, .15, 7.6)
        box(ink, s * 3.1, 10.12, z, .7, .06, 6.8)
        if (j % 3 === 0) box(rim, s * .68, 10.14, z, .34, .06, 1.54, 0, 0, s * .68)
      }
    }
  }
  use(solids)
  for (const [x, z] of beds) {
    drum(ink, x, 4, z, 12.6, 12, 12)
    drum(red, x, 9.8, z, 13, 1.5, 12)
    drum(ink, x, 11, z, 11.3, 1.4, 12)
    drum(hull, x, 11.61, z, 9.5, .54, 12)
  }
  use(detail)
  for (const [x, z] of beds) {
    drum(arc, x, 11.77, z, 10.4, .13, 24)
    drum(ink, x, 11.9, z, 7.8, .1, 24)
    drum(deck, x, 11.96, z, 5.5, .08, 12)
    for (let i = 0; i < 16; i++) {
      const a = i * turn / 16
      box(ochre, x + 11.7 * sin(a), 10.9, z + 11.7 * cos(a), 2.2, .94, 1.33, 0, 0, a)
    }
  }

  // Bridge cranes, travelling hoists and a suspended cruiser whose nose is still ribs.
  for (const [angle, height, ship] of [[-.87, 137, true], [1.11, 105, false], [2.71, 117, false], [-2.41, 90, false]]) {
    use(far, angle, 182)
    for (const s of [-1, 1]) {
      const x = 61 * s
      box(ink, x, 11, 0, 26, 23, 30)
      box(deck, x, 23, 0, 27, 2, 31)
      for (const z of [-8, 8]) {
        beam(red, [x + s * 9, 22, z], [x, height, z], 5, 5)
        beam(ochre, [x + s * 8, 22, z + 2.5], [x - s, height, z + 2.5], 1, .5)
        beam(red, [x - s * 7, 22, z], [x, height, z], 4, 4)
        beam(ink, [x, height - 21, z], [x - 22 * s, height, z], 2.8)
        beam(ink, [x, height - 21, z], [x + 19 * s, height, z], 2.8)
        if (s < 0) continue
        box(red, 0, height, z, 169, 3, 3)
        box(ochre, 0, height + 8, z, 168, 1.8, 2)
        for (let k = -10; k < 10; k++) {
          beam(red, [8 * k, height + (k % 2 ? 8 : 0), z], [8 * (k + 1), height + (k % 2 ? 0 : 8), z], 1.45)
        }
      }
      for (let y = 32; y < height - 14; y += 16) {
        box(ink, x, y, 0, 15, 2.7, 24)
        box(ochre, x, y + 1, 12, 14, .8, .8)
        beam(hull, [x, y, -8], [x, y + 16, 8], 1.6)
        beam(hull, [x, y, 8], [x, y + 16, -8], 1.6)
      }
      box(ink, x, height + 6, 0, 10, 13, 20)
      box(lamp, x, height + 13, 0, 3, 2, 3)
      const hook = ship ? 75 : height - 42
      box(hull, s * 31, height - 2, 0, 15, 8, 23)
      box(ochre, s * 31, height - 3, 12, 14, 4, 2)
      for (const z of [-7, 7]) for (const d of [-3, 3]) {
        box(ink, s * 31 + d, (height + hook) / 2, z, .5, height - hook, .5)
      }
      box(ochre, s * 31, hook, 0, 10, 4, 18)
      for (let k = -2; k <= 2; k++) box(ink, s * 31 + k * 1.85, hook, 9, .86, 4, .4, -.35)
    }
    if (!ship) continue
    box(ink, -6, 65, 0, 104, 5, 12)
    box(hull, -13, 64, 0, 81, 11, 15)
    box(deck, -19, 71, 0, 55, 4, 16)
    box(ink, -16, 76, 0, 15, 8, 8)
    box(rim, -17, 80, 0, 11, 5, 10)
    box(ink, -16, 81, 0, 15, 2.5, 11)
    box(arc, -16, 81, 5.6, 11, .6, .35)
    box(ink, -20, 88, 0, 1.3, 14, 1)
    for (const s of [-1, 1]) {
      box(ink, -34, 63, s * 10, 33, 9, 8)
      box(red, -33, 64, s * 14, 27, 6, 2)
      box(rim, -29, 66.7, s * 14.6, 19, 1, 2.6)
      box(ink, -52, 63, s * 10, 8, 11, 9)
      for (let k = 0; k < 5; k++) box(deck, -55 + k * 1.8, 63, s * 10, .9, 12, 10)
      for (let k = 0; k < 11; k++) {
        const x = -27 + k * 7, w = Math.min(11, (54 - x) * .32)
        beam(ochre, [x, 58, s * w * .6], [x, 69, s * w], 1.25)
        beam(deck, [x, 69, s * w], [x, 72, 0], 2)
        beam(hull, [x, 58, s * w * .6], [x, 58, 0], 1.45)
        if (x > -21 && x < 16) {
          box(k % 2 ? rim : deck, x, 65, s * 10.5, 6.6, 6.8, 1.4)
          box(ink, x, 67, s * 11.4, 5, 1.3, .7)
          box(arc, x, 67, s * 11.8, 3.8, .48, .25)
        }
      }
      beam(red, [14, 69, s * 12], [52, 67, s * 2], 2.1)
      beam(ink, [12, 59, s * 9], [51, 64, s * 2], 1.9)
    }
  }

  // The reactor is a walk-around silhouette. Blade stacks frame a clear glowing bore.
  use(solids)
  drum(ink, 0, 5, 0, 20, 13, 24, .97)
  drum(red, 0, 12, 0, 19.6, 2, 24)
  drum(hull, 0, 16.5, 0, 19.3, 7, 24, .72)
  drum(ink, 0, 21.5, 0, 13.5, 4, 24)
  drum(ink, 0, 34, 0, 6.92, 23, 24)
  drum(hull, 0, 45, 0, 12.5, 4, 24, 1.24)
  drum(ink, 0, 48, 0, 16, 2, 24)
  drum(deck, 0, 50, 0, 15.7, 2, 24, .78)
  drum(ink, 0, 53.46, 0, 6.45, 5.02, 24, .52)
  use(detail)
  for (const y of [21, 23.5, 42.5, 48]) drum(y === 48 ? red : ochre, 0, y, 0, y === 48 ? 16.2 : 13.8, .85, 24)
  for (const y of [22.5, 43.1]) drum(lamp, 0, y, 0, 12.8, .46, 24)
  drum(ink, 0, 13.27, 0, 19.75, .72, 24)
  drum(ochre, 0, 13.77, 0, 19.39, .42, 24)
  drum(ink, 0, 46.6, 0, 15.71, 1.1, 24)
  drum(rim, 0, 46.18, 0, 15.77, .29, 24)
  drum(ink, 0, 51.32, 0, 12.3, .88, 24)
  drum(ochre, 0, 51.82, 0, 11.94, .26, 24)
  for (let i = 0; i < 12; i++) {
    const a = turn * i / 12 + PI / 12
    use(solids, a, 0)
    box(hull, 0, 33, -13.6, 2.9, 23, 4)
    box(ink, 0, 20.5, -16, 4, 11, 5)
    box(red, 0, 49, -14, 3.45, 8, 5)
    if (i % 2) box(hull, 0, 53, -13, 2.3, 7.7, 3)
    use(detail, a, 0)
    // Each magnetic jaw is backed by a two-stage actuator and coolant return.
    box(ink, 0, 32.5, -15.9, 1.9, 18, 1.15)
    drum(rim, 0, 33, -16.58, .59, 15, 8)
    drum(ochre, 0, 29, -16.58, .85, 6.2, 8)
    drum(ink, 0, 32, -16.58, .92, .68, 8)
    drum(ochre, 0, 37.5, -16.58, .85, 3.6, 8)
    drum(ink, 0, 35.7, -16.58, .92, .68, 8)
    pipe(0x98543c, [[1, 42, -13.7], [1.84, 41, -15.3], [1.84, 39, -15.36],
      [1.84, 26, -15.36], [1.8, 24, -16.1], [1, 23, -18]], .41)
    for (const y of [27.6, 37.5]) drum(deck, 1.84, y, -15.36, .57, .74, 8)
    box(rim, 0, 20, -18.7, 3.6, 8.5, .86)
    box(red, 0, 21, -19.2, 2.8, 5.2, .42)
    for (let j = 0; j < 3; j++) {
      box(ink, 0, 19.5 + j * 1.4, -19.52, 2, .72, .4)
      box(lamp, 0, 19.5 + j * 1.4, -19.75, 1.75, .3, .26)
    }
    for (const y of [25.3, 40]) {
      box(red, 0, y, -14, 3.3, 2, 6.4)
      box(ink, 0, y, -17.28, 2.44, 1.12, .4)
      box(lamp, 0, y, -17.52, 1.49, .38, .18)
      for (const s of [-1, 1]) box(deck, s * 1.7, y, -13.71, .21, 1.46, 4.8)
    }
    box(ink, 0, 44.67, -16.38, 2.63, 2.81, .6)
    for (const x of [-.75, 0, .75]) box(deck, x, 44.72, -16.86, .4, 2.12, .57)
    box(ink, 0, 48, -16, 3.7, 2, 2.3)
    box(lamp, 0, 48, -17.3, 2.6, .54, .5)
    beam(deck, [0, 53.2, -13], [0, 49.17, -17], 2.6, .86)
    beam(ochre, [0, 53.49, -13.5], [0, 49.6, -17.35], .7, .48)
    if (i % 2) {
      box(ink, 0, 54.36, -14.6, 2.48, 2.2, .81)
      box(red, 0, 54.36, -15.08, 1.8, 1.46, .37)
      box(ochre, 0, 56.14, -13, 2.39, .55, 3.3)
    }
    if (i % 2) box(lamp, 0, 56.8, -13, 1.1, .3, 2)
    use(crown, a, 0)
    box(ink, 0, 52.5, -9, 4.8, 2, 2.4)
    box(lamp, 0, 53.6, -9, 4.2, .35, 1.2)
    use(rotor, a, 0)
    box(lamp, 0, 33, -7.3, .8, 18, 1.2)
  }
  const tint = { value: new T.Color() }
  const metal = steel(tint, clock)
  const escort = buildEscort(scene, far, kit, { ink, hull, deck, red, ochre, lamp, arc })
  finish(metal)
  const plasma = shade(`
    float a=atan(w.x,w.z);
    float u=w.y*.12-clock*.64;
    float turbulence=grain(3.*vec2(u,cos(a*3.+clock)));
    float beam=smoothstep(.62,.94,sin(6.28*u+a*3.+turbulence*2.));
    float glow=smoothstep(.57,.94,turbulence);
    float band=.8+.2*sin(clock*4.+a*6.);
    vec3 spark=mix(tint*band,vec3(1.,.96,.78),.45*beam+.55*glow);
    gl_FragColor=vec4(spark,1.);
  `)
  plasma.uniforms.tint = tint
  plasma.fragmentShader = 'uniform vec3 tint;\n' + plasma.fragmentShader
  const bore = new T.Mesh(new T.CylinderGeometry(7, 7, 20, 24), plasma)
  bore.position.y = 33
  const cap = new T.Mesh(new T.SphereGeometry(6.7, 24, 12), plasma)
  cap.position.y = 50.2
  scene.add(cap, bore)
  const flare = new T.PointLight(0xff5728, 720, 48)
  flare.position.y = 55
  scene.add(flare)
  // Wind carries the sparks on different paths so they don't move as a single sheet.
  const bits = new Float32Array(1300 * 3)
  for (let i = 0; i < bits.length; i += 3) {
    const a = random() * turn, r = 23 + random() * 184
    bits[i] = sin(a) * r
    bits[i + 1] = random() * 85
    bits[i + 2] = cos(a) * r
  }
  const sparks = new T.BufferGeometry()
  sparks.setAttribute('position', new T.BufferAttribute(bits, 3))
  scene.add(new T.Points(sparks, new T.ShaderMaterial({
    uniforms: { clock }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `uniform float clock; varying float fade;
      void main(){
        vec3 p=position;
        float seed=fract(sin(p.x*34.)*484.);
        p.y=mod(p.y+clock*(4.+6.*seed),85.);
        p.x+=p.y*.16+sin(p.z+clock)*1.8;
        vec4 v=modelViewMatrix*vec4(p,1.);
        fade=(1.-p.y/85.)*smoothstep(6.,25.,-v.z);
        gl_PointSize=clamp((95.+160.*seed)/(-v.z),1.,8.);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `varying float fade;
      void main(){
        vec2 u=gl_PointCoord-.5;
        gl_FragColor=vec4(1.,.56,.12,fade*(1.-smoothstep(.14,.5,length(u*vec2(1.4,.8)))));
        ${outputColor}
      }`,
  })))
  const hot = new T.Color(0xff4911), cool = new T.Color(0x13dbe8), alarm = new T.Color(0xff1468)
  const amber = new T.Color(0xffbe16)
  let rescue
  function update(t, stage = 0, progress = 0) {
    clock.value = t
    if (stage === 3) rescue ??= evacuation(scene, metal)
    rescue?.(stage === 3 ? progress : -1)
    if (stage === 0) flare.color.copy(hot).lerp(amber, progress)
    else if (stage === 1) flare.color.copy(amber).lerp(cool, progress)
    else flare.color.copy(stage === 2 ? alarm : cool)
    plasma.uniforms.tint.value.copyLinearToSRGB(flare.color)
    rotor.rotation.y = t * (stage === 2 ? .6 : .29)
    crown.rotation.y = -t * .24
  }
  update(0)
  return { solids, update, escort }
}
