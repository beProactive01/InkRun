import * as T from 'three'

const { sin, cos, PI, exp, max, min } = Math
const v = (...p) => new T.Vector3(...p)
const ice = 0xe6f5ff, chalk = 0xfff7e3, ink = 0x111729, black = 0x070a16
const blue = 0x304565, steel = 0x748ca9, gold = 0xffb43b, amber = 0xde7232
const sides = [-1, 1]

// One indexed mesh per joint. Down, flight feathers and the curved hooks on
// the toes all share this writer. Mirrored joints reuse the same buffers.
function plumage(own, material, owl) {
  const xyz = [], normals = [], colors = [], glow = [], triangles = []
  const palette = new Map()
  function vertex(p, n, color, light = 0) {
    if (!palette.has(color)) palette.set(color, new T.Color(color))
    const c = palette.get(color)
    xyz.push(p.x, p.y, p.z)
    normals.push(n.x, n.y, n.z)
    colors.push(c.r, c.g, c.b)
    glow.push(light)
  }
  function bridge(sides) {
    const base = glow.length - sides * 2
    for (let i = 0; i < sides; i++) {
      const a = base + i, b = base + (i + 1) % sides
      triangles.push(a, b, a + sides, b, b + sides, a + sides)
    }
  }
  function join(parent, at = [0, 0, 0]) {
    const geo = own(new T.BufferGeometry())
    for (const [name, data, size] of [['position',xyz,3],['normal',normals,3],['color',colors,3],['shine',glow,1]]) {
      geo.setAttribute(name, new T.Float32BufferAttribute(data, size))
    }
    geo.setIndex(triangles)
    const mesh = new T.Mesh(geo, material)
    mesh.position.set(...at)
    parent.add(mesh)
    xyz.length = normals.length = colors.length = glow.length = triangles.length = 0
    return mesh
  }
  function down(c, x, y, z, w, h, d, tilt = 0, yaw = 0, light = 0, count = 12) {
    const origin = v(x,y,z), q = new T.Quaternion().setFromEuler(new T.Euler(0,yaw,tilt))
    const rows = count / 2 + 1
    for (let i = 0; i <= rows; i++) {
      const t = PI * (i / rows - .5)
      for (let j = 0; j < count; j++) {
        const a = PI * j * 2 / count, u = cos(t) * cos(a), m = sin(t), r = cos(t) * sin(a)
        vertex(v(u*w,m*h,r*d).applyQuaternion(q).add(origin),
          v(u/w,m/h,r/d).normalize().applyQuaternion(q),c,light)
      }
      if (i) bridge(count)
    }
  }
  function hook(rows, count = 8) {
    const path = rows.map(r => v(...r.slice(0,3)))
    for (const [i,[,,,w,h,c,light]] of rows.entries()) {
      const along = path[Math.min(path.length-1,i+1)].clone().sub(path[Math.max(0,i-1)]).normalize()
      const top = along.clone().cross(v(1,0,0)).normalize(), side = top.clone().cross(along)
      for (let j = 0; j < count; j++) {
        const a = 2*PI*j/count
        vertex(path[i].clone().addScaledVector(side,w*cos(a)).addScaledVector(top,h*sin(a)),
          side.clone().multiplyScalar(cos(a)/w).addScaledVector(top,sin(a)/h).normalize(),c,light)
      }
      if (i) bridge(count)
    }
  }
  // Cambered vanes. The spine bends at the tip, with dark transverse bars
  // continuing around the leading and trailing edges of the flight feathers.
  function feather(start, end, width, base, tip, marked = false, face = [0,1,0]) {
    const from = v(...start), axis = v(...end).sub(from)
    const side = axis.clone().cross(v(...face)).normalize(), up = side.clone().cross(axis).normalize()
    const rows = marked
      ? [[0,.3,base],[.39,1,base],[.52,1,base],[.54,1,owl?steel:ice],[.61,1,owl?steel:ice],[.63,1,base],
        [.79,.92,base],[.83,.83,tip],[.95,owl?.6:.3,tip],[1,.02,tip]]
      : [[0,.28,base],[.38,1,base],[.7,.92,base],[.88,.68,tip],[1,.02,tip]]
    for (const [i,[u,w,c]] of rows.entries()) {
      const center = from.clone().addScaledVector(axis,u)
        .addScaledVector(up,width*(.31*sin(PI*u)-.11*u*u))
      for (let j = 0; j < 6; j++) {
        const a = j*PI/3
        const p = center.clone().addScaledVector(side,w*width*sin(a)).addScaledVector(up,w*width*(.165*cos(a)-.27*sin(a)**2))
        const n = up.clone().multiplyScalar(cos(a)).addScaledVector(side,sin(a)*.32).normalize()
        vertex(p,n,c)
      }
      if (i) bridge(6)
    }
  }
  return {down, hook, feather, join}
}

function finish(own) {
  return own(new T.ShaderMaterial({
    vertexColors: true, side: T.DoubleSide,
    uniforms: { opening:{value:0}, charge:{value:0}, hurt:{value:0}, death:{value:0} },
    vertexShader: `
      attribute float shine;
      varying vec3 pigment, n, viewDir, local;
      varying float eye;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        viewDir=-p.xyz;
        eye=shine;
        pigment=color;
        local=position;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform float charge, hurt, death, opening;
      varying vec3 pigment, n, viewDir, local;
      varying float eye;
      void main(){
        vec3 N=normalize(n), V=normalize(viewDir);
        if(dot(N,V)<0.) N=-N;
        float sun=dot(N,normalize(mat3(viewMatrix)*vec3(-.46,.69,.51)));
        float facing=clamp(dot(N,V),0.,1.);
        float light=.22+.18*smoothstep(-.4,-.31,sun)+.28*smoothstep(.03,.11,sun)+.31*smoothstep(.54,.65,sun);
        vec3 color=pigment*light*mix(vec3(.63,.76,1.23),vec3(1.09,1.,.9),light);
        color*=smoothstep(.0,.28,facing)*.73+.27;
        float outer=pow(1.-facing,3.)*smoothstep(-.6,.1,sun);
        color+=outer*vec3(.25,.42,.64);
        // Pigment lies on the vanes, so the chevrons follow the chest
        // continuously as it rolls. Fade individual bars at distance.
        if (eye<-.5) {
          float x=abs(local.x), z=local.z;
          float f=3.53*z-1.22*x*x-.84*x+.13*sin(8.3*x)+1.19*local.y;
          float plumes=40.*x+12.*z+3.*sin(12.*z-4.*local.y);
          f+=.069*sin(plumes);
          float w=max(.04,fwidth(f));
          float bars=abs(fract(f+.5)-.5);
          float flecks=smoothstep(.02,.16,x+.04*sin(24.*z))*(1.-smoothstep(1.04,1.37,z));
          float tips=.5+.5*sin(plumes+1.7*floor(f+.5));
          float mark=1.-smoothstep(.056-w*.5,.11+.096*tips+w*.5,bars);
          color*=1.-.72*flecks*mark*(1.-smoothstep(.23,.59,w))*smoothstep(.03,.38,tips);
        }
        color+=pigment*max(0.,eye)*(.78+2.1*charge);
        color+=charge*(.08+.61*pow(1.-facing,2.))*vec3(1.,.22,.026);
        if(opening>0.){
          float light=clamp(1.92*pow(1.-facing,2.)+max(0.,eye),0.,1.);
          color=mix(color,vec3(1.,.69,.09)+light*.28,opening*light);
        }
        color=mix(color,vec3(1.,.54,.36),.54*hurt);
        color*=1.-death*.68;
        gl_FragColor=vec4(color,1.);
      }`,
  }))
}

export function buildCreature(large, own, messenger=false) {
  const o = new T.Group(), frame = new T.Group(), material = finish(own)
  const { down, hook, feather, join } = plumage(own, material, large)
  o.add(frame)
  if (large) frame.scale.set(2.28,2.39,2.14)
  const mantle = large || messenger ? ice : blue, under = large || messenger ? chalk : 0xffe4b3
  const slate = large || messenger ? 0xa5bcda : 0x213651
  const bodyWidth = large ? .87 : .63, bodyHeight = large ? .91 : .69
  // Taper from the breastbone to the tail, keeping a full crop at the neck.
  down(mantle,0,.04,0,bodyWidth,bodyHeight,1.55,0,0,0,18)
  down(under,0,-.16,.33,bodyWidth*.94,bodyHeight*.91,1.14,0,0,-1,24)
  for (const sign of sides) {
    for (let i=0;i<7;i++) {
      const a = (i+.5)/7*1.42
      const x = sign*bodyWidth*.92*sin(a), y = -.16-bodyHeight*.87*cos(a)
      feather([x*.65,y*.62,1.14],[x*1.12,y*1.08,-.26],.17,under,i%2?slate:mantle,false,[sign*sin(a),-cos(a),0])
      feather([x*.6,-y*.58,.65],[x*.88,-y*.68,-1.35],.19,mantle,i%2?slate:steel)
    }
    for(let j=0;j<6;j++){
      const a=.116+j*.198
      const x=sign*sin(a)*bodyWidth, y=cos(a)*bodyHeight+.065
      feather([x*.42,y*.64,1.12],[x*1.06,y*1.12,-.19+.06*sin(5*a)],
        .156,mantle,slate,false,[sign*sin(a),cos(a),.27])
    }
  }
  join(frame)
  // Face discs on the owl and the dark moustache of a peregrine.
  const cheek = large ? .91 : .52, brow = large ? .78 : .52
  down(large||messenger?ice:ink,0,.02,0,cheek,brow,large?.73:.64,0,0,0,20)
  for(const sign of sides) {
    if (large) {
      down(slate,sign*.39,0,.395,.524,.659,.38,-sign*.22,0,0,16)
      down(chalk,sign*.37,-.04,.485,.486,.604,.34,-sign*.18,0,0,16)
      for (let i=0;i<8;i++){
        const a=i*PI*.143-.56
        feather([sign*(.39+.195*sin(a)),.016-.195*cos(a),.799],
          [sign*(.41+.479*sin(a)),-.022-.588*cos(a),.572],.085,0xa4b6cc,0xf5ecda,false,[0,0,1])
      }
      for (let j=0;j<11;j++) {
        const a=(j/10-.56)*PI
        feather([sign*.37,-.04,.55],[sign*(.39+.58*cos(a)),.697*sin(a),.26],.124,ice,j%4===1?steel:ice,false,[0,0,1])
      }

    } else {
      down(chalk,sign*.33,-.18,.11,.216,.298,.441,sign*.36,-sign*.24)
      down(ink,sign*.39,-.132,.326,.102,.341,.133,sign*.37,sign*.64)
      feather([sign*.21,.253,.27],[sign*.62,.228,-.45],.103,chalk,steel,false,[sign,1,0])
    }
    const angle = sign*(large?.105:.47)
    const x = sign*(large?.345:.26), y = large?.062:.045, z = large?.79:.497
    const eye = (color,off,r,h,d,light=0) =>
      down(color,x+off*sin(angle),y,z+off*cos(angle),r,h,d,0,angle,light,16)
    eye(ink,.036,large?.292:.17,large?.273:.175,.092)
    eye(large?gold:amber,.068,large?.226:.139,large?.225:.145,.071,.59)
    eye(black,.106,large?.123:.081,large?.151:.107,.054)
    down(0xffffff,x+.152*sin(angle)-.032*cos(angle),y+.047,z+.152*cos(angle)+.032*sin(angle),.03,.03,.022,0,0,1.13,8)
    // Brow tip sweeps away from the beak above the eyes.
    down(large?slate:ink,x,y+(large?.187:.105),z+.097,large?.383:.21,large?.116:.057,.087,sign*.36,angle)
    const base=y+(large?.223:.124)
    down(large?ice:gold,x,base,z+.106,large?.38:.198,large?.087:.032,.089,sign*.38,angle)
    for (let i=0;i<4;i++){
      const a=i/3
      const from=[x*(.24+a*.36),base-.062*a,z+.093]
      const to=large ? [sign*(.833-.12*a),base+.31-.23*a,z-.17] :
        [sign*.51,base+.165-.13*a,z-.257]
      feather(from,to,large?.103:.061,large?ice:gold,large?slate:blue,false,[0,0,1])
    }
  }
  const billZ = large?.825:.6
  down(large?ink:gold,0,-.078,billZ,.181,.14,.176)
  for(const s of sides) down(black,s*.101,-.065,billZ+.133,.037,.021,.02,0,s*.38)
  hook([[0,-.086,billZ,.169,.072,large?ink:gold],[0,-.091,billZ+.167,.143,.105,large?ink:amber],
    [0,-.132,billZ+.292,.096,.099,blue],[0,-.227,billZ+.37,.056,.06,ink],[0,-.336,billZ+.335,.005,.004,black]],12)
  const head = join(frame,[0,large?.483:.27,large?1:1.18])
  hook([[0,0,0,.144,.051,ink],[0,-.038,.165,.11,.067,ink],[0,.012,.287,.026,.023,steel]])
  down(0xc34244,0,.024,.095,.09,.033,.134)
  const jaw = join(head,[0,-.191,billZ])
  for (let i=-5;i<=5;i++){
    const f = i/5
    feather([f*.28,-.02,0],[f*(large?.94:.63),-.086-.12*f*f,-1.58+.31*f*f],.195,mantle,large?slate:ink,true)
  }
  const tail = join(frame,[0,0,-.93])
  // Build a single wing and mirror the rig at the shoulder. The elbow
  // draws back on the upstroke and the primaries lag behind at the wrist.
  down(mantle,.44,0,-.055,.745,.263,.571)
  // The leading marginal coverts overlap the shoulder, then recede
  // toward the elbow. A second staggered row frames the underside.
  for(let i=0;i<6;i++){
    const x=.18*i
    feather([x-.22,.18,.186],[x+.25,-.11,.523-.29*(x-.43)**2],.136,slate,large?ice:steel,false,[0,0,1])
    feather([x-.16,-.085,.18],[x+.25,-.266,-.42],.183,slate,under,false,[0,-1,0])
  }
  for(let i=0;i<7;i++){
    const u=i/6
    feather([.75*u-.14,.052,.17],[u*1.05+.08,-.223+.093*u,large?-1.27:-1.08],.205,mantle,slate,true)
    feather([.68*u-.12,.164,.368],[u*1.14+.12,-.041,-.736],.19,large?chalk:steel,mantle)
  }
  const upper = join(frame,[.374,.18,.23])
  down(mantle,.483,.015,.143,.767,.2,.48,0,-.47)
  for(let i=0;i<6;i++){
    const x=.18*i
    feather([x-.18,.052,.324+x*.35],[x+.31,-.108,.48+x*.44],.124,slate,large?ice:steel,false,[0,0,1])
    feather([x-.12,-.12,.28+x*.35],[x+.24,-.26,-.51],.145,slate,under,false,[0,-1,0])
  }
  for(let i=0;i<7;i++){
    const u=i/6
    feather([.82*u-.088,.011,u*.43],[u*1.35+.02,-.15-.09*u,large?-1.07:-.92+u*.19],.228,mantle,slate,true)
    feather([.8*u-.062,.091,u*.42+.18],[u*1.26+.09,-.034,-.67+.19*u],.183,large?chalk:steel,mantle)
  }
  const fore = join(upper,[1,.012,-.221])
  down(mantle,.28,0,-.093,.58,.157,.39,0,.16)
  for(let i=0;i<10;i++) {
    const u=i/9
    const x=large? .21+1.969*sin(u*1.55) : .18+2.17*u
    const z=large? -1.73+1.49*u**1.8 : -1.31+.56*u**1.9
    feather([u*.46-.084,.036,.14-.04*u],[x,.03-.16*cos(u*2.81),z],large?.248:.205,mantle,large||messenger?steel:ink,true)
    feather([u*.47-.072,.102,.21],[x*.64,.041,z*.59],.172,mantle,large?slate:ink)
  }
  const hand = join(fore,[.925,.017,.428])
  const other = upper.clone()
  other.scale.x=-1
  other.position.x=-upper.position.x
  frame.add(other)
  // Tarsus and grasping toes. One hind claw opposes three front claws.
  down(under,0,.095,-.132,.184,.421,.199)
  down(mantle,0,-.19,-.16,.185,.264,.276)
  for(const s of sides)for(let i=0;i<4;i++){
    const a=i*.76+.38
    feather([s*.137*sin(a),.13,-.16+.137*cos(a)],[s*.17*sin(a),-.391,-.16+.2*cos(a)],
      .096,under,mantle,false,[s*sin(a),0,cos(a)])
  }
  hook([[0,-.17,-.13,.128,.104,under],[0,-.423,-.164,.071,.079,large?ice:amber],
    [0,-.655,.103,.062,.066,large?ice:gold]])
  const leg = join(frame,[large?.416:.324,0,0])
  if(large)leg.scale.set(1.23,1.29,1.24)
  for(const side of [-1,0,1,2]){
    const behind=side===2, spread=behind?-.042:.163*side
    const reach=behind?-.25:!side?.376:.311
    hook([[0,0,0,.065,.065,gold],[spread*.65,-.042,reach*.6,.063,.059,amber],
      [spread,-.03,reach,.051,.054,gold],[spread,-.058,reach*1.28,.046,.051,ink],
      [spread,-.135,reach*1.35,.027,.028,black],[spread,-.204,reach*1.17,.004,.005,ink]],6)
  }
  const foot = join(leg,[0,-.655,.103])
  const left = leg.clone()
  left.scale.x=-leg.scale.x
  left.position.x=-leg.position.x
  frame.add(left)
  if(messenger){
    // The red identification band stays on the moving left ankle.
    hook([[0,-.45,-.135,.094,.102,gold],[0,-.48,-.098,.111,.114,0xfa261c],
      [0,-.56,-.005,.111,.114,0xd71923],[0,-.585,.024,.094,.102,gold]],12)
    join(left)
  }
  const wings=[[upper,fore,hand],[other,other.children[0],other.children[0].children[0]]]
  const legs=[[leg,foot],[left,left.children[0]]]
  let cycle = 0
  function animate(t,dt,{windup=0,strike=0,hurt=0,death=0,speed=0,bank=0,counter=0}={}) {
    material.uniforms.opening.value=counter
    cycle += dt*(large?4.39:7.4)*(1+.49*speed)
    // Carry the high guard pose into the first part of the strike. The
    // ankles swing forward below the keel before the wings fold back.
    const draw=strike>0?max(0,1-strike/.35):windup
    const beat=sin(cycle), pull=draw*draw*(3-2*draw)
    const dive=max(0,sin(PI*strike))**.81
    const reach=min(1,pull*.64+dive)
    const cry=max(pull,.86*dive,hurt)
    const glide=(.7+.3*sin(t*.98))*(1-death)*(1-pull)*(1-dive)
    frame.position.y=(large?.214:.116)*(-beat*glide+.48*sin(PI*windup))
    frame.rotation.x=-.055+beat*.05*glide-.39*pull-.21*reach+.17*hurt+.83*death
    frame.rotation.z=.035*sin(t*2.4)+.16*hurt+death*death*2.75
    head.rotation.set(.065+.4*pull+.144*reach-.08*cry+.67*death,
      .125*sin(t*1.45)*(1-pull)*(1-dive)+bank*.34,-.087*sin(t*2.43)+.16*hurt+.54*bank)
    jaw.rotation.x=.05+cry*.86+.14*death
    tail.rotation.set(-.105-.20*sin(cycle-.62)*glide-.40*pull+.37*dive,.13*sin(t*2.03)-.32*bank,.1*beat-.18*bank)
    tail.scale.x=.92+.52*pull+.41*dive
    for(const [i,[shoulder,elbow,wrist]] of wings.entries()){
      const side=i?-1:1
      shoulder.rotation.z=side*(.09+.53*beat*glide+.78*pull-.3*dive)+.13*hurt-.35*death
      shoulder.rotation.y=side*(.09+.16*speed+.52*dive+.53*death-.19*pull)+bank*.32
      shoulder.rotation.x=-.163-.162*cos(cycle)*glide+side*.21*bank
      elbow.rotation.z=.085+.22*sin(cycle-.67)*glide-.35*dive+.49*death
      elbow.rotation.y=-.095-.22*Math.max(0,cos(cycle))*glide+.47*dive
      wrist.rotation.z=-.09+.325*sin(cycle-1.39)*glide-.16*pull-.51*death
      wrist.rotation.y=.11+.18*sin(cycle-.27)*glide+.24*dive+.3*death
      const [shin,toes]=legs[i]
      shin.position.y=(large?-.568:-.403)-reach*(large?.436:.287)
      shin.position.z=-.112+.414*reach
      shin.rotation.x=1.19-2.13*reach-.84*death
      shin.rotation.z=side*(.052*sin(t*3)+reach*.245)
      toes.rotation.x=-.48+.94*reach
    }
    material.uniforms.charge.value=Math.max(pull,dive*.73)
    material.uniforms.hurt.value=hurt
    material.uniforms.death.value=death
  }
  animate(0,0)
  return {o, animate}
}
