import { creaturePool } from './creature-combat.js'
import { buildSquid } from './fauna-squid.js'
import { makeInk } from './squid-ink.js'
import { buildScorpion } from './fauna-scorpion.js'
import { buildTug, buildMedCrate } from './forge-tug.js'
import { sectorDevice } from './sector-devices.js'
import { buildGunship, passDevice, ejectPilot, messengerPath } from './pass-art.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const V = (...a) => new T.Vector3(...a)
const tau = Math.PI * 2
const sin = Math.sin

// Dynamic objects belong to one operation. Never dispose the cached ship
// meshes, the pilot or the overworld's material when leaving a level.
export function operationArt(scene, props, hot, snow=false) {
  const owned = new Set()
  const own = item => { owned.add(item); return item }
  let flyby
  const creatures=creaturePool(snow?'pass':hot?'forge':'archive',own)
  const tugs=[]
  let usedTugs=0,coverMat,coverGeo,boltGeo,aimMat,boltStreak,boltCore,boltWhite
  const boltMat=[],boltHalo=[]
  const boltPaint=[]
  const materials = new Map()
  const color = hot ? 0xffba42 : 0x60faff
  const hull = 0x233045, trim = hot ? 0xf56430 : 0xe0a94e
  const cube = own(new T.BoxGeometry())
  const gem = own(new T.OctahedronGeometry(1))
  const ball = own(new T.IcosahedronGeometry(1, 2))
  const ring = own(new T.TorusGeometry(1, .026, 6, 60))
  const hoop = own(new T.TorusGeometry(1, .075, 8, 28))
  const pipe = own(new T.CylinderGeometry(1, 1, 1, 8))
  const ribbon = own(new T.PlaneGeometry(1,1,24,1))
  const trails = []
  const root = new T.Group()
  scene.add(root)
  const fx = []
  let bossModel,parachute,messenger,flame,scorpion,squid,ink,fireball,breathing=false
  // A pulsing range marker is visible from inside the threatened volume.
  // The forge uses a rising fire line and the archive marks a fixed blast.
  const zone = new T.Group()
  const danger = own(new T.MeshBasicMaterial({color:0xff452c,transparent:true,opacity:.38,
    depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}))
  const surface = own(hot ? new T.CylinderGeometry(1,1,1,72,1,true) : new T.SphereGeometry(1,36,20))
  const field = new T.Mesh(surface,danger)
  zone.add(field)
  const trimGeo = own(new T.TorusGeometry(1, hot?.002:.008,5,72))
  const edge = own(new T.MeshBasicMaterial({color:0xff753b}))
  for(let i=0;i<3;i++){
    const m=new T.Mesh(trimGeo,edge)
    if(hot){m.rotation.x=1.571;m.position.y=(i-1)*.5}
    else if(i===0)m.rotation.x=1.571
    else if(i===1)m.rotation.y=1.571
    zone.add(m)
  }
  scene.add(zone);zone.visible=false
  function telegraph(pulse,t,wings){
    if (bossModel) bossModel.update(t,wings)
    zone.visible=!!pulse
    if(!pulse)return
    danger.opacity=.095+.055*(1+sin(t*14))
    if(hot){
      const height=2+10*pulse.left/2.65
      if(pulse.local){
        zone.position.copy(pulse.anchor)
        zone.scale.set(32,12,32)
      }else{
        zone.position.set(0,pulse.level-height/2,0)
        zone.scale.set(94,height,94)
      }
    }else{
      zone.position.copy(pulse.anchor)
      zone.scale.setScalar(pulse.radius ?? 16)
      zone.rotation.set(.35,t*.65,0)
    }
  }
  function put(parent, g, c, x=0, y=0, z=0, lit=false) {
    const key = lit ? -c : c
    if (!materials.has(key)) materials.set(key, own(lit ? new T.MeshLambertMaterial({ color: c }) : new T.MeshBasicMaterial({ color: c })))
    const m = new T.Mesh(g, materials.get(key))
    m.position.set(x, y, z)
    parent.add(m)
    return m
  }
  function box(parent, c, x, y, z, w, h, d) {
    const m = put(parent, cube, c, x, y, z, true)
    m.scale.set(w, h, d)
    return m
  }
  function unit(kind, p) {
    if(kind==='squid'){
      squid??=buildSquid(own)
      const o=squid.o
      o.visible=true;o.position.copy(p);o.quaternion.identity()
      squid.animate(0,0,{})
      root.add(o)
      return {o,animal:squid,large:true}
    }
    if(kind==='scorpion'){
      if(!scorpion){
        const animal=buildScorpion(own)
        const harness=props?fitHarness(animal):null
        scorpion={o:animal.o,animal,harness,large:true}
      }
      const {o,animal,harness}=scorpion
      o.visible=true;o.position.copy(p);o.quaternion.identity()
      animal.animate(0,0,{})
      harness?.update({},false,false)
      root.add(o)
      return scorpion
    }
    if(kind==='beast'||kind==='hunter'||kind==='messenger'){
      const animal=creatures.borrow(kind==='beast',kind==='messenger')
      animal.o.position.copy(p)
      root.add(animal.o)
      return animal
    }
    const o = new T.Group()
    o.position.copy(p)
    root.add(o)
    const halo = new T.Group()
    o.add(halo)
    if(kind==='tug'){
      const tug=tugs[usedTugs++]??=buildTug(own)
      tug.animate(0,0,{})
      o.add(tug.o)
      return {o,halo,tug}
    }
    if(kind==='medkit'){
      coverMat??=own(new T.ShaderMaterial({
        transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
        blending:T.AdditiveBlending,
        vertexShader:`
          varying vec3 local,eye,N;
          void main(){
            local=position;
            vec4 p=modelViewMatrix*vec4(position,1.);
            eye=-p.xyz;
            N=normalMatrix*normal;
            gl_Position=projectionMatrix*p;
          }`,
        fragmentShader:`
          varying vec3 local,eye,N;
          void main(){
            float rim=1.-abs(dot(normalize(eye),normalize(N)));
            float stripe=abs(local.y);
            float band=1.-smoothstep(.004,.012,abs(stripe-.075));
            float glow=.014+.55*pow(rim,4.)+.16*band;
            gl_FragColor=vec4(.09,.85,1.,glow);
          }`
      }))
      coverGeo??=own(new T.SphereGeometry(1,56,32))
      const cover=new T.Mesh(coverGeo,coverMat)
      cover.visible=false
      o.add(buildMedCrate(own),cover)
      put(halo,ring,0x78ffff).scale.setScalar(3.1)
      return {o,halo,cover}
    }
    if(sectorDevice(kind,o,halo,{put,box,ball,pipe,cube,ring,hoop,hot,snow})){
      let shield
      if(kind==='captain'||kind==='relay'){
        shield=new T.Group()
        for(const tilt of [-.6,.6]){
          const band=put(shield,ring,0x52faff)
          band.scale.setScalar(kind==='captain'?6.2:4.4)
          band.rotation.y=tilt
        }
        halo.add(shield)
        shield.visible=false
      }
      return {o,halo,shield}
    }
    if(snow && passDevice(kind,o,halo,{put,box,ball,pipe,cube,ring,hoop}))return {o,halo}
    if (kind === 'boat') {
      // The ship and engines belong to the forge. Only the protection
      // indicator belongs to the encounter, so a retry can reuse the ship.
      put(halo,ring,0x7ffbff,0,0,2).scale.setScalar(5.2)
    } else if (kind === 'route') {
      const tint=p.y < 22 ? 0x71f9ff : 0xffc04d
      const rim=put(o,ring,tint)
      rim.scale.setScalar(4.5)
      for(let i=0;i<4;i++){
        const a=tau*i/4
        const mark=put(halo,cube,tint,4.4*Math.cos(a),4.4*Math.sin(a))
        mark.rotation.z=a
        mark.scale.set(.5,1.08,.32)
      }
    } else if (kind === 'switch') {
      // Insulated copper contacts around the emergency power socket.
      const core=put(o,pipe,hull,0,0,0,true)
      core.rotation.x=1.57
      core.scale.set(1.26,1,1.26)
      put(o,hoop,0xefa14a,0,0,.55,true).scale.setScalar(1.44)
      put(o,ball,0x79faff,0,0,.46).scale.set(.90,.90,.26)
      for(const sign of [-1,1]) {
        box(o,trim,sign*1.69,0,0,.42,1.58,.95)
        box(o,0xf5f1e4,0,sign*1.58,0,1.8,.35,.8)
        put(o,cube,0xc8fffc,sign*1.68,0,.51).scale.set(.11,1.1,.12)
      }
      put(halo,ring,0xb9ffff).scale.setScalar(2.17)
    } else if(kind === 'capsule'){
      // Two rescue seats, with independent portholes and lifting cradles.
      for (const side of [-1,1]){
        const x=side*1.64
        put(o,ball,0xef912e,x,0,0,true).scale.set(1.57,2.65,1.45)
        put(o,ball,0x203c4d,x,.48,.61,true).scale.set(1.27,1.48,.98)
        put(o,ball,0x4cbfcf,x,.58,.82,true).scale.set(1.07,1.22,.90)
        put(o,ball,0xc4fcff,x-.26,.92,1.67).scale.set(.45,.113,.053)
        for(const y of [-1.46,1.87]){
          const band=put(o,hoop,hull,x,y,0,true)
          band.rotation.x=1.571
          band.scale.setScalar(y<0?1.34:1.15)
        }
        box(o,0xeee5c7,x,-1.47,1.09,1.21,.97,.36)
        for(const v of [0,1])put(o,cube,0xe64128,x,-1.46,1.3).scale.set(v?.78:.23,v?.23:.78,.07)
        box(o,hull,x,-2.69,0,2.72,.55,2.7)
        put(o,pipe,0x93ffff,x,2.72,0).scale.set(.31,.4,.31)
      }
      box(o,trim,0,-2.26,0,5.7,.35,1.8)
      put(halo,ring,color).scale.setScalar(4.7)
    } else if (kind === 'record' || kind === 'link') {
      const pod = new T.Mesh(props.geometries.pod, props.mat)
      o.add(pod)
      pod.scale.setScalar(2.6)
      put(halo, ring, color).scale.setScalar(4)
      for (const sign of [-1, 1]) {
        const loop = put(halo, ring, color, 0, 2*sign)
        loop.rotation.x = Math.PI / 2
        loop.scale.setScalar(2.5)
      }
    } else if (kind === 'seal' || kind === 'pump' || kind === 'echo') {
      const pump = kind === 'pump'
      put(o, gem, pump ? 0xff563d : 0xffce4b).scale.set(2.3,3.5,2.3)
      put(halo, hoop, hull).scale.setScalar(4)
      put(halo, ring, color).scale.setScalar(4.4)
      for (let i=0; i<6; ++i) {
        const a = tau*i/6
        box(halo, trim, Math.cos(a)*4, Math.sin(a)*4, 0, 1.2, 1.45, 2.8).rotation.z = a
        put(halo, cube, color, Math.cos(a)*4, Math.sin(a)*4, 1.45).scale.set(.45,.9,.1)
      }
      if (pump) {
        const column = put(o, pipe, hull, 0,-p.y/2,0,true)
        column.scale.set(1.35,p.y,1.35)
        for (let y=6; y<p.y; y+=6) put(o,pipe,color,0,-y).scale.set(1.55,.4,1.55)
      }
    } else if (kind === 'boss') {
      // A stage retry reuses the same three rigid parts and shader.
      bossModel ??= makeBoss(hot,own,snow)
      o.add(bossModel.hull)
      halo.add(bossModel.rotor)
    } else {
      const ship = new T.Mesh(kind==='guard' ? props.geometries.heavy : props.geometries.drone, props.mat)
      ship.scale.setScalar(kind==='guard' ? 1.65 : 1.25)
      o.add(ship)
      put(o, cube, 0xff4752,0,.45,1.55).scale.set(2,.28,.4)
    }
    return { o, halo }
  }

  function fitHarness(animal){
    const rack=new T.Group()
    rack.matrixAutoUpdate=false
    animal.o.add(rack)
    const clamp=new T.Group()
    rack.add(clamp)
    clamp.position.set(0,2.05,-.55)
    box(clamp,hull,0,0,0,3.86,.64,1.6,true)
    box(clamp,0xefede5,0,.34,0,3.36,.16,1.28,true)
    for(const s of [-1,1]){
      box(clamp,0xe24c14,s*1.58,.12,0,.38,.89,1.79,true)
      box(clamp,0x253657,s*1.98,-.85,0,.46,2.35,1.49,true).rotation.z=s*.23
      box(clamp,0xc2d8e2,s*2.22,-1.82,0,.27,.45,1.58,true)
      box(clamp,0x11eeff,s*2.335,-1.75,0,.12,.18,.96)
    }
    for(let j=-1;j<=1;j++)box(clamp,0x12faff,j*.63,.47,0,.39,.15,1.06)
    const disc=put(clamp,ring,0x36f6ff,0,.66,0)
    disc.rotation.x=Math.PI*.5
    const spot=put(animal.o,ball,0xffed8b)
    const shade=new T.Mesh(own(new T.PlaneGeometry(17,19)),own(new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{dark:{value:1}},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 v;uniform float dark;
        void main(){
          vec2 q=2.*v-1.;
          float c=1.-smoothstep(.16,.96,length(q*vec2(1.17,1.1)));
          float claws=1.-smoothstep(.1,.4,length(abs(q-vec2(0.,-.52))-vec2(.49,0.)));
          gl_FragColor=vec4(.012,.004,.018,(.72*c+.36*claws)*dark);
        }`,
    })))
    shade.rotation.x=-Math.PI/2;shade.position.y=-2.46
    animal.o.add(shade)
    return {update(p,open,freed){
      rack.matrix.copy(animal.back)
      rack.matrixWorldNeedsUpdate=true
      clamp.visible=!freed&&!(p.death>.45)
      disc.visible=open
      disc.scale.setScalar(1.35+.66*(p.stun||0))
      shade.material.uniforms.dark.value=1-(p.death||0)
      spot.visible=p.windup>.16 || p.strike>0&&p.strike<.255
      spot.position.copy(animal.tip)
      spot.scale.setScalar(.34+.65*(p.windup||1))
    }}
  }
  function cinder(p,dir){
    fireball??=makeFireball(own,!props)
    const m=new T.Mesh(fireball.geo,fireball.material)
    root.add(m)
    m.position.copy(p)
    m.lookAt(p.clone().add(dir))
    m.frustumCulled=false
    return m
  }
  function line(a,b,c,r=.09,life=.10) {
    const mesh = put(root,pipe,c)
    if(c===0xff5239){
      aimMat??=own(new T.ShaderMaterial({
        transparent:true,depthWrite:false,
        vertexShader:`
          varying float depth;
          void main(){
            vec4 view=modelViewMatrix*vec4(position,1.);
            depth=-view.z;
            gl_Position=projectionMatrix*view;
          }`,
        fragmentShader:`
          varying float depth;
          void main(){
            gl_FragColor=vec4(1.,.085,.041,.9*smoothstep(.9,3.5,depth));
            #include <colorspace_fragment>
          }`
      }))
      mesh.material=aimMat
    }
    mesh.position.lerpVectors(a,b,.5)
    const delta=b.clone().sub(a)
    mesh.scale.set(r,delta.length(),r)
    mesh.quaternion.setFromUnitVectors(V(0,1,0),delta.normalize())
    fx.push({mesh,life,total:life,r})
    return mesh
  }
  // A salvo has a cooldown much longer than the burn. Reuse one curved,
  // camera-facing strip per launcher, with fixed endpoints for each shot.
  function missile(index,start,end,orientation) {
    const mesh=trails[index]??=makeTrail(ribbon,own)
    const {origin,goal,arc,life}=mesh.material.uniforms
    origin.value.copy(start)
    goal.value.copy(end)
    arc.value.set(index%2?-3:3,2.1+index*.64,0)
      .multiplyScalar(Math.min(1,start.distanceTo(end)/26)).applyQuaternion(orientation)
    life.value=1
    root.add(mesh)
    fx.push({mesh,life:.22,total:.22,trail:life})
  }
  function flash(at,c,size=2,open=false) {
    if(!open){
      const mesh=put(root,ball,0xfffbe8)
      mesh.position.copy(at)
      mesh.scale.setScalar(size*1.15)
      fx.push({mesh,life:.12,total:.12,size:size*1.15})
      const halo=put(root,ball,c)
      halo.position.copy(at)
      halo.scale.setScalar(size*2)
      fx.push({mesh:halo,life:.24,total:.24,size:size*2})
    }
    const wave=put(root,ring,c)
    wave.position.copy(at)
    fx.push({mesh:wave,life:.3,total:.3,wave:size*3.4,base:open?6:0})
    if(size>=.6){
      const wave2=put(root,ring,0xfff1cf)
      wave2.position.copy(at)
      fx.push({mesh:wave2,life:.46,total:.46,wave:size*5.2,base:open?6:0})
    }
    const n=size>=.6?18:10
    for (let i=0;i<n;i++){
      const spark = put(root,gem,i%3===0 ? 0xfffccc : c)
      spark.position.copy(at)
      const ang=i*2.4+Math.random()*.5
      if(open)spark.position.add(V(6*Math.cos(ang),6*Math.sin(ang),0))
      const dir=V(Math.cos(ang),Math.sin(ang),Math.cos(i*4)+Math.random()-.5).normalize()
      spark.quaternion.setFromUnitVectors(V(0,1,0),dir)
      const k=.6+Math.random()*1.1
      fx.push({mesh:spark,life:.3+Math.random()*.28,total:.58,vel:dir.multiplyScalar(size*8*k),size:Math.max(.5,size)*(.8+k*.5),len:.6+k*1.3})
    }
  }
  function update(dt,cam) {
    if(flame && !breathing)flame.jet.visible=false
    breathing=false
    for (let i=fx.length-1;i>=0;i--) {
      const f=fx[i], m=f.mesh
      f.life-=dt
      if (f.life<=0) {m.removeFromParent();fx.splice(i,1);continue}
      const u=f.life/f.total
      if(f.trail) f.trail.value=u
      else if(f.r) m.scale.x=m.scale.z=u*f.r
      else if(f.wave) {m.quaternion.copy(cam.quaternion);m.scale.setScalar(f.base+f.wave*(1-u))}
      else if(f.vel) {m.position.addScaledVector(f.vel,dt);m.scale.set(.09,.56*(f.len||1),.09).multiplyScalar(u*f.size)}
      else m.scale.setScalar(u*f.size)
    }
  }
  return {
    unit, line, missile, cinder, flash, update, color, telegraph,
    // A pair crosses the camera in the first shot. The larger hunter then
    // banks towards the lens. The same rigs fight the player a moment later.
    flyby(cam,elapsed,duration,t,dt){
      if(!flyby){
        flyby=[creatures.borrow(false),creatures.borrow(false),creatures.borrow(true)]
        for(const m of flyby)scene.add(m.o)
      }
      const u=elapsed/duration, f=u<.5?2*u:2*u-1
      const world=(x,y,z)=>V(x,y,z).applyQuaternion(cam.quaternion).add(cam.position)
      for(const [i,m] of flyby.entries()){
        m.o.visible=(i===2)===(u>=.5)
        if(!m.o.visible)continue
        if(i===2){
          const x=10-10*f-16*f*f*f,z=-42+32*f
          m.o.position.copy(world(x,3.1-5*f,z))
          m.o.lookAt(world(x-4-12*f*f,1.5-5*f,z+13))
          m.o.rotateZ(-f*.33)
          m.animal.animate(t,dt,{speed:.7,windup:Math.max(0,(f-.26)/.74)})
        }else{
          const x=-26+60*f-9*i,z=-23-9*i+4*f
          m.o.position.copy(world(x,2.1-4.8*i+Math.sin(4*f),z))
          m.o.lookAt(world(x+16,1-4.5*i,z+9))
          m.o.rotateZ(.19*Math.sin(f*4))
          m.animal.animate(t,dt,{speed:.66})
        }
      }
    },
    finishFlyby(){
      if(!flyby)return
      for(const m of flyby){m.o.removeFromParent();m.animal.busy=false}
      flyby=null
    },
    landing(u,t,dt){
      parachute ??= ejectPilot(own)
      if(!parachute.group.parent)root.add(parachute.group)
      parachute.animate(u)
      if(!messenger){
        messenger=creatures.borrow(false,true)
        root.add(messenger.o)
      }
      const bird=messenger.o
      messengerPath.getPoint(u,bird.position)
      bird.lookAt(messengerPath.getTangent(u).add(bird.position))
      bird.rotateZ(-.46*sin(2*tau*u))
      messenger.animal.animate(t,dt,{speed:.35+.45*sin(u*Math.PI)})
    },
    breath(from,to,t,f){
      flame??=dragonBreath(own)
      if(!flame.jet.parent)root.add(flame.jet)
      flame.draw(from,to,t,f)
      breathing=true
    },
    inkCloud(at,dir){
      ink??=makeInk(own)
      ink.material.uniforms.age.value=0
      ink.scale.setScalar(1)
      ink.position.copy(at)
      ink.lookAt(at.clone().add(dir))
      root.add(ink)
      return ink
    },
    ice(p,dir){
      const spike=new T.Group()
      root.add(spike)
      spike.position.copy(p)
      spike.lookAt(p.clone().add(dir))
      put(spike,gem,0xc3fcff).scale.set(.47,.47,2.2)
      for(let i=0;i<4;i++){
        const a=i*tau/4
        const chip=put(spike,gem,i%2?0x4fafff:0x6ae8ff,.35*Math.cos(a),.35*sin(a),-.53)
        chip.scale.set(.27,.27,1.7)
        chip.rotation.set(.15*sin(a),-.15*Math.cos(a),a)
      }
      put(spike,gem,0x86ecff,0,0,-2.5).scale.set(.15,.15,2.4)
      return spike
    },
    bolt(p,large,dir) {
      // A hot elongated slug with a fading crossed-plane streak, not a ball.
      const g=new T.Group()
      const len=large?9:6, wid=large?1.5:.8
      const col=large?0xff8a2a:0xff3a52
      if(!boltStreak){
        boltStreak=[0,1].map(k=>{
          const geo=own(new T.PlaneGeometry(1,1));geo.rotateX(Math.PI/2);geo.translate(0,0,-.5);if(k)geo.rotateZ(Math.PI/2)
          return geo
        })
        boltCore=own(new T.SphereGeometry(1,14,10))
      }
      const mat=boltMat[+large]??=own(new T.ShaderMaterial({
        transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
        uniforms:{c:{value:new T.Color(col)}},
        vertexShader:'varying vec2 vu;void main(){vu=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'uniform vec3 c;varying vec2 vu;void main(){float l=pow(vu.y,1.6);float e=1.-smoothstep(.0,.5,abs(vu.x-.5));float a=l*(.25+.75*e)*e;gl_FragColor=vec4(mix(c,vec3(1.,.9,.7),l*l),a);}'
      }))
      for(const geo of boltStreak){const m=new T.Mesh(geo,mat);m.scale.set(wid,wid,len);m.frustumCulled=false;g.add(m)}
      const halo=new T.Mesh(boltCore,boltHalo[+large]??=own(new T.MeshBasicMaterial({color:col,transparent:true,opacity:.55,blending:T.AdditiveBlending,depthWrite:false})))
      halo.scale.set(wid*.55,wid*.55,wid*1.5);g.add(halo)
      const core=new T.Mesh(boltCore,boltWhite??=own(new T.MeshBasicMaterial({color:0xffffff})))
      core.scale.set(wid*.2,wid*.2,wid*.9);g.add(core)
      g.traverse(o=>o.frustumCulled=false)
      root.add(g)
      g.position.copy(p)
      g.lookAt(p.clone().add(dir))
      return g
    },
    clear() { root.clear(); creatures.reset(); usedTugs=0; fx.length=0 },
    dispose() { this.finishFlyby(); zone.removeFromParent(); root.removeFromParent(); for (const resource of owned) resource.dispose() },
  }
}

// Keep the luminous tip at the collision point. Only the tail stretches
// behind it. A missed round passing the camera must not cover the sight.
function tracer(large){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{hot:{value:new T.Color(large?0xff8124:0xff2348)}},
    vertexShader:`
      varying vec3 n,v;
      varying float decay,fade;
      void main(){
        float trail=max(0.,-position.z);
        vec3 p=position;
        p.z-=trail*trail*3.2;
        p.xy*=1.26-.75*trail;
        vec4 point=modelViewMatrix*vec4(p,1.);
        float radius=length(modelViewMatrix[0].xyz);
        fade=smoothstep(3.2,11.,-modelViewMatrix[3].z/radius);
        decay=trail;
        n=normalMatrix*normal;
        v=-point.xyz;
        gl_Position=projectionMatrix*point;
      }`,
    fragmentShader:`
      uniform vec3 hot;
      varying vec3 n,v;
      varying float decay,fade;
      void main(){
        float facing=abs(dot(normalize(v),normalize(n)));
        float edge=smoothstep(.02,.3,facing);
        float heat=smoothstep(.64,.99,facing-.64*decay);
        float band=1.-smoothstep(.025,.07,abs(facing-.58));
        vec3 color=mix(hot,vec3(1.,.8,.42),heat)+.37*band*vec3(1.,.68,.36);
        float alpha=fade*edge*(1.-smoothstep(.08,.96,decay));
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`
  })
}

// One continuous hot core, a torn trailing edge and a bright curved lip.
// Taper the preview before it crosses the description in the guide.
function makeFireball(own,preview){
  const geo=own(new T.SphereGeometry(1,44,26))
  const material=own(new T.ShaderMaterial({
    transparent:true,depthWrite:false,defines:preview?{PREVIEW:1}:{},
    vertexShader:`
      varying vec3 N,V,q;
      varying float opacity;
      void main(){
        q=position;
        float f=max(0.,-q.z);
        float a=atan(q.y,q.x)+2.3*f;
        float tongues=.63+.24*sin(5.*a)+.13*sin(8.*a+1.);
        vec3 p=vec3(q.xy*(1.12+.18*tongues-.51*f),q.z-5.2*f*f*tongues);
        vec4 v=modelViewMatrix*vec4(p,1.);
        V=-v.xyz;N=normalMatrix*normal;
        gl_Position=projectionMatrix*v;
        opacity=smoothstep(1.,3.6,V.z);
        #ifdef PREVIEW
          vec2 ndc=gl_Position.xy/max(.01,gl_Position.w);
          opacity*=smoothstep(-.17,.015,ndc.x)*smoothstep(-.25,-.12,ndc.y);
        #endif
      }`,
    fragmentShader:`
      varying vec3 N,V,q;
      varying float opacity;
      void main(){
        float side=abs(dot(normalize(N),normalize(V)));
        float a=atan(q.y,q.x)-q.z*2.;
        float f=.1*sin(a*4.+sin(q.z*10.))+.07*sin(9.*a-q.z*7.);
        float heat=side*.63+q.z*.62+.26+f;
        vec3 c=mix(vec3(1.,.035,.006),vec3(1.,.41,.023),smoothstep(.0,.45,heat));
        c=mix(c,vec3(1.,.97,.57),smoothstep(.45,.69,heat));
        c+=vec3(.12,.65,.21)*smoothstep(.85,.99,heat);
        gl_FragColor=vec4(c,opacity*smoothstep(-1.08,-.52,q.z+f)*(.72+.28*side));
        #include <colorspace_fragment>
      }`,
  }))
  return {geo,material}
}

function makeTrail(geometry,own) {
  const material=own(new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{origin:{value:V()},goal:{value:V()},arc:{value:V()},life:{value:1}},
    vertexShader:`
      uniform vec3 origin,goal,arc;
      uniform float life;
      varying vec3 strip;
      void main(){
        float t=uv.x, side=2.*uv.y-1.;
        vec3 p=mix(origin,goal,t)+4.*t*(1.-t)*arc;
        vec3 d=goal-origin+4.*(1.-2.*t)*arc;
        vec3 view=(modelViewMatrix*vec4(p,1.)).xyz;
        vec2 n=cross(view,mat3(modelViewMatrix)*d).xy;
        float depth=max(0.,-view.z);
        // Cap apparent width even when a turning camera crosses the arc.
        float w=min(depth*.005,.19)*(.45+.55*life);
        view.xy+=n/max(.0001,length(n))*side*w;
        strip=vec3(t,side,depth);
        gl_Position=projectionMatrix*vec4(view,1.);
      }`,
    fragmentShader:`
      uniform float life;
      varying vec3 strip;
      void main(){
        float r=abs(strip.y);
        float core=1.-smoothstep(.06,.46,r);
        float glow=1.-smoothstep(.08,1.,r);
        float fade=smoothstep(2.6,8.,strip.z)*smoothstep(0.,.045,strip.x);
        float heat=smoothstep(.0,.38,strip.x+life-.67);
        vec3 c=mix(vec3(1.,.24,.015),vec3(1.,.90,.52),core);
        gl_FragColor=vec4(c,fade*(.41*glow+.57*core)*life*(.36+.64*heat));
        #include <colorspace_fragment>
      }`,
  }))
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  return mesh
}

// Each boss has a stationary chassis, one large rotor driven by the encounter,
// and an independent counter-rotating assembly. The pilots aim at the central lens.
function makeBoss(hot, own, snow) {
  const time = { value:0 }
  const finish = own(new T.ShaderMaterial({
    uniforms:{ time },
    vertexColors:true,
    vertexShader:`
      attribute float light;
      varying vec3 C,N,V,P;
      varying float lamp;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal;
        C=color;
        V=-p.xyz;
        P=position;
        lamp=light;
        gl_Position=projectionMatrix*p;
      }
    `,
    fragmentShader:`
      uniform float time;
      varying vec3 C,N,V,P;
      varying float lamp;
      void main(){
        vec3 n=normalize(N),v=normalize(V);
        vec3 r=reflect(-v,n);
        float edge=pow(max(0.,1.-abs(dot(v,n))),3.);
        float key=dot(n,normalize(vec3(-.47,.85,.42)));
        float value=.35+.27*smoothstep(-.12,-.08,key)+.27*smoothstep(.15,.23,key)+.31*smoothstep(.56,.63,key);
        float brushed=P.x*.71+P.y*.32+time*.45;
        float glint=abs(r.x+.35*r.y+.32+.06*sin(brushed));
        float sky=smoothstep(.42,.91,r.y);
        float sheen=.5+.5*cos(brushed);
        float bend=.28*smoothstep(.45,.9,sheen)+.31*smoothstep(.94,.98,sheen);
        vec3 metal=C*(vec3(.9,.94,1.)*(value*(.76+bend)+.13*n.y)+.26*sky);
        metal+=vec3(.012,.025,.046)*bend;
        metal+=(.15+.7*C)*vec3(.67,.85,1.)*(sky+.34*edge);
        metal+=(.15+.64*C)*vec3(1.,.84,.58)*(1.-smoothstep(.02,.12,glint));
        metal+=vec3(.48,.24,.11)*edge*smoothstep(-.4,.4,r.x);
        float cycle=1.+.11*sin(time*3.2+P.y*.44);
        if(P.z>4.61&&length(P.xy)<1.22) {
          float lens=1.-length(P.xy)*.76;
          cycle*=.6+1.15*lens;
        }
        gl_FragColor=vec4(mix(metal,C*lamp*cycle,min(1.,lamp)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))

  if(snow)return buildGunship(own,finish)

  // Build beveled cut plates, turned fittings and inset lights directly into
  // the moving part they belong to. Only the merged buffers reach the GPU.
  const hull=[], rotor=[], iris=[]
  const on=(part,a=0,x=0,y=0)=>({part,a,x,y})
  const face=on(hull), dial=on(rotor)
  function add(g,geo,c,x,y,z,light) {
    geo.translate(x,y,z).rotateZ(g.a).translate(g.x,g.y,0)
    const source=geo.index?geo.toNonIndexed():geo
    source.deleteAttribute('uv')
    const rgb=new T.Color(c), n=source.attributes.position.count
    const colors=new Float32Array(n*3)
    for(let i=0;i<n;i++)rgb.toArray(colors,i*3)
    source.setAttribute('color',new T.BufferAttribute(colors,3))
    source.setAttribute('light',new T.BufferAttribute(new Float32Array(n).fill(light),1))
    g.part.push(source)
  }
  function plate(g,c,z,d,xy,b=.08,light=0) {
    const path=new T.Shape(xy.map(([x,y])=>new T.Vector2(x,y)))
    const shell=new T.ExtrudeGeometry(path,{depth:d,bevelEnabled:b>0,bevelSegments:1,bevelSize:b,bevelThickness:b})
    add(g,shell,c,0,0,z,light)
  }
  function hub(g,c,x,y,z,r,d,n=32,light=0) {
    add(g,new T.CylinderGeometry(r,r*1.04,d,n).rotateX(Math.PI/2),c,x,y,z,light)
  }
  function rim(g,c,z,r,w,light=0) {
    add(g,new T.TorusGeometry(r,w,8,r>4?64:36),c,0,0,z,light)
  }
  function strip(g,c,x,y,z,w,h,d,light=0) {
    add(g,new T.BoxGeometry(w,h,d),c,x,y,z,light)
  }
  const ink=0x0a1528, steel=0x2c405b, ivory=0xd8e5e9, gold=0xe6a350
  const teal=0x4df7ff, red=0xe34728, ember=0xff4d14, flame=0xffbe32
  const lamp=hot?flame:teal, armor=hot?red:ivory, mount=hot?0x502136:0x12516c

  // Recess the rotor behind the widest wing tips even at full bank.
  hub(dial,steel,0,0,-1.12,4.94,1.66,16)
  hub(face,ink,0,0,-2.77,3.88,4.63,16)
  if (hot) {
    // The forge has a bank of overlapping hot ceramic impellers. Each
    // leading edge is still incandescent where it has left the furnace.
    rim(dial,ink,-1.8,8.67,.75)
    rim(dial,gold,-1.12,8.68,.19)
    rim(dial,ember,-1.6,9.54,.21,1.6)
    for (let i=0;i<12;i++) {
      const a=on(rotor,tau*i/12)
      const long=i%2===0
      const r=long?15.55:13.72
      plate(a,ink,-2.7,1.52,[[7.5,-.97],[9.1,-1.54],[r,-.3],[r-.93,1.37],[10.9,2.16],[8.1,.86]],.15)
      plate(a,long?red:mount,-1.01,.47,[[8.85,-1.2],[r-.33,-.2],[r-1.03,1.25],[11,1.93],[8.68,.74]])
      plate(a,ember,-.46,.06,[[9.46,-.84],[r-.42,-.18],[r-.7,.25],[10.12,-.08]],.02,1.6)
      plate(a,flame,-.42,.05,[[9.46,-.84],[r-.62,-.2],[9.8,-.52]],0,1.4)
      hub(a,steel,8.73,0,-.44,.76,.4,8)
      hub(a,flame,8.73,0,-.17,.36,.24,8,1.24)
      if(long) {
        plate(a,ink,-2.6,.75,[[4.4,-.17],[8.61,-.91],[8.64,.93],[4.2,1.05]])
        plate(a,red,-1.76,.14,[[4.57,.26],[8.36,-.45],[8.16,.21],[4.37,.82]])
      }
      for(let j=0;j<3;j++)strip(a,ink,10.65+j*.48,.86,-.37,.24,.93,.2)
    }
  } else {
    // A dark enamel station clock with a winding brass bezel and suspended
    // escapement. The four cardinal stones have the same cut as the seals.
    rim(dial,gold,-1.85,10.95,1.12)
    rim(dial,ink,-.85,10.94,.63)
    rim(dial,gold,-.44,10.31,.18)
    rim(dial,gold,-.44,11.5,.18)
    rim(dial,teal,-1.16,12.36,.13,1.22)
    rim(dial,teal,-1.3,9.44,.078,1.19)
    for(let i=0;i<60;i++){
      const a=on(rotor,tau*i/60)
      if(i%5)strip(a,gold,10.93,0,-.2,.55,.12,.15)
      else {
        const main=i%15===0
        plate(a,gold,-.42,.48,[[8.52,0],[10.88,-.52],[main?13.72:12.12,0],[10.88,.52]],.045)
        plate(a,main?teal:ivory,.11,.12,[[9.44,0],[10.88,-.25],[main?12.95:11.87,0],[10.88,.25]],.01,1.14)
      }
    }
    for(let i=0;i<8;i++) {
      const a=on(rotor,tau*(i+.5)/8)
      plate(a,gold,-2.1,.3,[[4.3,-.66],[10,1.29],[10,1.7],[4.5,.28]])
    }
  }

  // Paired gun pods. Swept wings on the keeper echo train wheel guards.
  // The foundry's heavy press arms carry shielded banks of cooling vents.
  for (const s of [-1,1]) {
    const side=(c,z,d,pts,b,light)=>plate(face,c,z,d,pts.map(([x,y])=>[s*x,y]),b,light)
    if(hot) {
      side(ink,-1.2,2.85,[[2,-1],[5.2,-3.3],[9.6,-2.8],[11.4,1.6],[8.5,3.53],[4,2.65]],.19)
      side(steel,1.75,1.35,[[4,-1.32],[9.43,-1.32],[10.5,1.6],[8.25,3.45],[5,2.8]],.15)
      side(red,2.72,.76,[[4.71,1.64],[9.6,.85],[11.25,2.55],[8.3,4.47],[5.52,4.18]],.17)
      side(gold,3.64,.16,[[7.98,4.35],[8.73,4.13],[10.31,1.73],[9.72,1.14]])
      side(mount,3.6,.32,[[4.72,1.6],[5.3,5.6],[7.05,7.81],[6.28,3.36],[7.13,1.37]])
      side(flame,4.03,.08,[[5.21,1.84],[5.64,5.22],[6.58,6.83],[5.93,4.78],[5.89,1.68]],.015,1.48)
      for(let j=0;j<4;j++) {
        const x=s*(6.83+.65*j),y=2.27-j*.14
        strip(face,ink,x,y,3.66,.58,.87,.13)
        strip(face,ember,x,y,3.75,.3,.62,.08,1.55)
      }
    }else{
      side(ink,-1.18,2.68,[[2.9,-2.53],[7.95,-2.12],[13.98,3.45],[8.5,3.16],[4,2.41]],.13)
      side(ivory,1.61,.77,[[3.69,-.31],[8.58,1.94],[13.95,3.51],[9.43,3.8],[4.75,2.85]],.13)
      side(gold,2.53,.1,[[4.8,2.62],[7.97,3.41],[12.54,3.46],[7.78,2.93]])
      side(mount,2.52,.16,[[5.74,1.23],[7.81,2.35],[9.43,2.46],[7.1,1.26]],.03)
      side(teal,2.71,.03,[[6.33,1.39],[7.92,2.21],[8.53,2.24],[7.01,1.42]],0,1.33)
      side(teal,1.58,.11,[[7.1,.45],[12.8,2.96],[8.47,.75]],0,1.45)
      side(mount,1.25,.75,[[3.44,-1.95],[6.1,-.35],[11.69,-3.85],[6.48,-3.07]])
      side(gold,2.12,.13,[[6.13,-2.72],[10.87,-3.66],[6.25,-1.68]])
      side(teal,2.32,.04,[[6.4,-2.36],[9.28,-3.18],[6.21,-2.03]],0,1.26)
    }
    const x=s*(hot?7.65:6.55),y=hot?-1.57:-1.06
    const pod=on(hull,0,x,y)
    hub(pod,ink,0,0,2,hot?2.09:1.54,3,10)
    hub(pod,armor,0,0,3.49,hot?1.88:1.41,.68,10)
    hub(pod,steel,0,0,3.91,hot?1.68:1.2,.37,10)
    if(hot){
      for(let j=0;j<3;j++){
        const a=on(hull,tau*j/3+Math.PI/2,x,y)
        hub(a,ink,.83,0,4.26,.68,1,12)
        hub(a,gold,.83,0,4.8,.57,.32,12)
        hub(a,ink,.83,0,4.98,.48,.16,12)
        hub(a,ember,.83,0,5.08,.31,.09,12,1.85)
      }
    }else{
      rim(pod,gold,4.13,.94,.12)
      hub(pod,ink,0,0,4.18,.86,.19,20)
      hub(pod,teal,0,0,4.3,.62,.16,20,1.23)
      hub(pod,ivory,0,0,4.4,.31,.1,16,1.38)
    }
  }

  // A lantern lens floats above a shuttered iris, with an independent
  // sweep hand on the clock and an aperture turbine on the forge.
  hub(face,ink,0,0,-.24,5.27,3.74,hot?8:24)
  hub(face,mount,0,0,1.25,4.97,2.76,hot?8:32)
  rim(face,gold,2.6,4.67,.27)
  rim(face,ink,2.86,4.02,.49)
  rim(face,lamp,3.24,4.31,.09,1.24)
  for (let i=0;i<(hot?8:12);i++) {
    const a=on(hull,tau*i/(hot?8:12))
    if (hot) {
      plate(a,red,2.55,.96,[[3.84,-1.04],[4.66,-1.74],[5.52,-1.13],[5.52,1.13],[4.66,1.74],[3.84,1.04]],.11)
      strip(a,ink,4.94,0,3.68,.47,1.73,.28)
      strip(a,flame,4.94,0,3.84,.18,1.47,.08,1.55)
    }else {
      plate(a,ivory,2.57,.69,[[4.12,-.59],[4.83,-1.03],[5.5,0],[4.83,1.03],[4.12,.59]])
      hub(a,gold,4.89,0,3.46,.27,.38,10)
    }
  }
  hub(face,ink,0,0,3.11,3.75,.64)
  rim(face,gold,3.51,3.67,.13)
  const wheel=on(iris)
  if (hot) {
    for(let i=0;i<12;i++) {
      const a=on(iris,tau*i/12)
      plate(a,steel,3.51,.42,[[1.74,-.54],[2.65,-.13],[3.45,.74],[3.15,1.61],[1.82,.17]],.05)
      plate(a,ember,3.99,.12,[[1.8,-.37],[2.56,-.08],[3.28,.72],[2.51,.18]],0,1.65)
    }
  } else {
    for(let i=0;i<24;i++) {
      const a=on(hull,tau*i/24)
      strip(a,ivory,3.07,0,3.54,i%2?.31:.66,i%2?.09:.18,.17,1.08)
    }
    for(const k of [-1,1]){
      const a=on(iris,k===1?.84:2.48)
      plate(a,gold,3.84,.29,[[1.58,-.29],[k>0?5.66:4.13,0],[1.58,.29]],.06)
      plate(a,teal,4.22,.03,[[1.72,-.13],[k>0?4.88:3.39,0],[1.72,.13]],0,1.18)
    }
  }
  rim(wheel,gold,4.12,1.95,.21)
  hub(face,ink,0,0,3.41,1.77,1.94)
  rim(face,hot?ember:teal,4.47,1.51,.1,1.22)
  const eye=hot?flame:0xff2a46
  hub(face,eye,0,0,4.46,1.19,.36,hot?6:36,1.26)
  hub(face,hot?0xfff4a7:0xff9786,0,0,4.66,.78,.19,hot?6:32,1.02)
  add(face,new T.SphereGeometry(.6,20,12),ivory,0,0,4.76,1.75)
  const mesh=list=>new T.Mesh(own(mergeGeometries(list)),finish)
  const chassis=mesh(hull),shutter=mesh(iris),fan=mesh(rotor)
  chassis.add(shutter)
  fan.position.z=-3.45
  return {
    hull:chassis,rotor:fan,iris:shutter,
    update(t){
      time.value=t
      this.iris.rotation.z=t*(hot?-1.57:.47)
      this.rotor.rotation.x=.19*sin(t*.95)
      // Rock the entire chassis about the lens. The muzzle stays aligned
      // with the reticle and the spinning shutter stays seated in the hull.
      this.hull.rotation.y=.18*sin(t*.72)
      this.hull.rotation.x=.095*sin(t*.96)
      this.hull.position.set(0,0,-4.76).applyQuaternion(this.hull.quaternion)
      this.hull.position.z+=4.76
    },
  }
}

// Concentric sheets of flame shaped along the same clipped ray as damage.
// Distance (in metres) drives the turbulence, so shortening the stream
// against a rock does not squeeze the flames into tiny ripples.
function dragonBreath(own) {
  const heat={value:0},reach={value:1},clock={value:0}
  const sections=[]
  for(let i=0;i<3;i++){
    const g=new T.CylinderGeometry(1,1,1,18,80,true)
    g.rotateX(Math.PI/2);g.translate(0,0,.5)
    g.setAttribute('shell',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(i*.5),1))
    sections.push(g)
  }
  const geometry=own(mergeGeometries(sections))
  sections.forEach(g=>g.dispose())
  const material=own(new T.ShaderMaterial({
    uniforms:{heat,reach,clock},transparent:true,depthWrite:false,
    side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float shell;
      uniform float heat,reach,clock;
      varying vec4 ember;
      void main(){
        float z=position.z*reach;
        float f=z*.63-clock*18.;
        float a=uv.x*6.2831853;
        float n=sin(f*.52+3.*a)+.52*sin(f*.97-5.*a)+.24*sin(11.*a+f*1.63);
        float width=(.59+2.67*(1.-exp(-.079*z)))*(.31+.68*shell);
        float r=width*(1.+(.11+.12*shell)*n)*heat;
        float tip=1.-smoothstep(.62,1.,position.z);
        vec2 flick=vec2(sin(f*.45),cos(f*.71))*min(.31,z*.051);
        vec3 p=vec3(position.xy*r*(.25+.75*tip)+flick,z);
        ember=vec4(shell,position.z,n,f);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float heat;
      varying vec4 ember;
      void main(){
        float layer=ember.x;
        float flow=ember.z+.34*sin(ember.w*2.36-ember.z);
        float tongues=1.-smoothstep(.58,1.0,ember.y+.119*flow);
        float fade=smoothstep(-.16, .05,ember.y)*tongues*heat;
        vec3 c=mix(vec3(1.,.82,.27),vec3(1.,.246,.016),min(1.,2.*layer));
        c=mix(c,vec3(.85,.038,.005),max(0.,2.*layer-1.));
        float blaze=mix(.86,.31,layer)*smoothstep(-1.65,1.,flow+.71-layer*.64);
        gl_FragColor=vec4(c,fade*blaze);
      }`,
  }))
  const jet=new T.Mesh(geometry,material)
  jet.frustumCulled=false
  return {jet,draw(from,to,t,f){
    heat.value=Math.min(1,f*11,(1-f)*11)
    reach.value=from.distanceTo(to)
    clock.value=t
    jet.position.copy(from);jet.lookAt(to)
    jet.visible=reach.value>.01 && heat.value>0
  }}
}
