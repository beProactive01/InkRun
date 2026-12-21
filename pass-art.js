import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { PI,sin,cos }=Math
const navy=0x172137,ink=0x091328,steel=0x526985,trim=0xe2f4ff,gold=0xffae32
const orange=0xf4462b,red=0xff332a,blue=0x59f9ff,mint=0x8cffda

// The patrol aircraft has a reinforced cockpit, swept plates, two ducted
// fans, hydraulic nacelles and six separate gun barrels. The wing hubs
// coincide with the destructible motors used by the combat simulation.
export function buildGunship(own,material) {
  const hull=new T.Group(),rotor=new T.Group(),fans=[]
  let batch=[]
  function add(geometry,c,glow=0){
    const g=geometry.index?geometry.toNonIndexed():geometry
    g.deleteAttribute('uv')
    const rgb=new T.Color(c),n=g.attributes.position.count,a=new Float32Array(n*3)
    for(let i=0;i<n;i++)rgb.toArray(a,i*3)
    g.setAttribute('color',new T.BufferAttribute(a,3))
    g.setAttribute('light',new T.BufferAttribute(new Float32Array(n).fill(glow),1))
    batch.push(g)
  }
  function join(){
    const g=own(mergeGeometries(batch))
    for(const part of batch)part.dispose()
    batch=[]
    return new T.Mesh(g,material)
  }
  function panel(points,c,z,d,bevel=.08,light=0){
    const path=new T.Shape(points.map(p=>new T.Vector2(...p)))
    add(new T.ExtrudeGeometry(path,{depth:d,bevelEnabled:true,bevelSegments:1,bevelThickness:bevel,bevelSize:bevel}).translate(0,0,z),c,light)
  }
  function bar(c,x,y,z,w,h,d,rot=0,glow=0){
    add(new T.BoxGeometry(w,h,d).rotateZ(rot).translate(x,y,z),c,glow)
  }
  function jet(c,x,y,z,r,d,light=0){
    add(new T.CylinderGeometry(r,r*1.08,d,20).rotateX(PI/2).translate(x,y,z),c,light)
  }
  function ring(c,x,y,z,r,w,light=0){
    add(new T.TorusGeometry(r,w,8,40).translate(x,y,z),c,light)
  }
  panel([[-5,2],[-3,4],[3,4],[5,2],[4,-2.5],[1.5,-4],[-1.5,-4],[-4,-2.5]],navy,-8,11,.33)
  panel([[-4,1],[-2,3.4],[2,3.4],[4,1],[2,-1],[-2,-1]],steel,3,3,.18)
  for(const s of [-1,1]){
    const side=(points,...params)=>panel(points.map(([x,y])=>[x*s,y]),...params)
    side([[3,-.6],[8,-.9],[15,.2],[21,3.1],[10,2.8],[4,2.3]],navy,-6,6,.18)
    side([[4,2.5],[13,3],[23,6.6],[20,3],[6,1.1]],trim,-5,3,.13)
    side([[16,3.4],[23,6.6],[20,3],[17,2.5]],orange,-5.1,3.3)
    side([[3,2],[8,7],[9,7.2],[7,1.4]],steel,-9,5)
    side([[6.5,5.3],[8,7],[9,7.2],[8,4.8]],gold,-9.05,5.3)
    side([[4,-1.4],[10,-2],[6,-3.8],[3,-3]],steel,-3.5,4)
    side([[3.4,-1.5],[5.5,-2.4],[3.3,-4.3],[1.8,-2.9]],trim,0,4.7)
    side([[.23,3.1],[1.8,3.1],[3.37,1.22],[.6,.43]],ink,5.96,.4)
    side([[.4,2.93],[1.73,2.93],[2.9,1.49],[.72,1.03]],0x24aabb,6.37,.16,.045)
    side([[.54,2.72],[1.27,2.72],[.74,1.52]],0x90ffff,6.56,.03,.02,1.1)
    bar(gold,3.15*s,3.41,2.9,1.3,.26,2.4,-s*.54)
    bar(trim,5*s,1,-1.1,2.3,2.5,7)
    for(let i=0;i<5;i++)bar(ink,5*s,i*.37+.12,2.5,1.46,.19,.27)
    jet(ink,s*7,-1.1,1,1.84,5)
    jet(steel,s*7,-1.1,3.48,1.6,1)
    for(let i=0;i<3;i++){
      const a=i*PI*2/3,x=s*(7+.8*cos(a)),y=-1.1+.8*sin(a)
      jet(ink,x,y,4.72,.51,2.3)
      jet(orange,x,y,5.88,.46,.47)
      jet(ink,x,y,6.14,.36,.11)
      jet(gold,x,y,6.21,.2,.03,1.5)
    }
    const x=s*13
    jet(navy,x,1.1,-2.9,3.81,6.35)
    jet(ink,x,1.1,.44,3.5,.32)
    ring(trim,x,1.1,0,3.95,.42)
    ring(orange,x,1.1,1,3.69,.3)
    ring(red,x,1.1,1.31,3.68,.09,1.34)
    for(let i=0;i<16;i++){
      const a=i*PI/8
      bar(i%4===0?gold:steel,x+cos(a)*4.19,1.1+sin(a)*4.19,-1,.56,.77,4,a)
      if(i%4===0)bar(0xffdb78,x+cos(a)*4.2,1.1+sin(a)*4.2,1.08,.23,.61,.15,a,1.45)
    }
  }
  jet(ink,0,-1.38,3.45,2.31,6.1)
  ring(gold,0,-1.38,6.53,1.86,.22)
  jet(red,0,-1.38,6.64,1.52,.18,1.36)
  jet(0xffef9b,0,-1.38,6.8,.73,.19,1.6)
  hull.add(join())
  for(const s of [-1,1]){
    for(let i=0;i<12;i++){
      const a=i*PI/6
      bar(steel,cos(a)*2.18,sin(a)*2.18,0,2.17,.51,.29,a+.25)
      bar(blue,cos(a)*3.06,sin(a)*3.06,.17,.19,.37,.11,a,.95)
    }
    jet(ink,0,0,.08,1.19,1)
    ring(trim,0,0,.5,.98,.13)
    jet(orange,0,0,.53,.82,.44)
    const fan=join()
    fan.position.set(s*13,1.1,1)
    hull.add(fan);fans.push(fan)
  }
  const burnt=own(new T.MeshLambertMaterial({color:0x2c3444}))
  return {hull,rotor,update(t,wings){
    material.uniforms.time.value=t
    for(const [i,fan] of fans.entries()){
      const stopped=wings?.[i]?.hp===0
      fan.material=stopped?burnt:material
      if(!stopped)fan.rotation.z=(i?-1:1)*t*4.5
    }
  }}
}

export function passDevice(kind,o,halo,{put,box,ball,pipe,cube,ring,hoop}){
  const glow=(c,x,y,z,w,h,d)=>{const m=put(o,cube,c,x,y,z);m.scale.set(w,h,d);return m}
  const rim=(part,c,r,z=0)=>put(part,ring,c,0,0,z).scale.setScalar(r)
  if(kind==='conduit'){
    rim(o,navy,7.3);rim(o,mint,7);rim(o,blue,7.53)
    for(let i=0;i<8;i++){
      const a=i*PI/4,x=cos(a),y=sin(a)
      box(o,steel,x*7.24,y*7.24,0,1.2,1.62,1).rotation.z=a
      glow(gold,x*6.91,y*6.91,0,.3,1.35,1.09).rotation.z=a
    }
  }else if(kind==='mine'){
    put(o,ball,ink,0,0,0,true).scale.setScalar(2.5)
    for(let i=0;i<8;i++){
      const a=i*PI/4
      box(o,i%2?orange:gold,2.36*cos(a),2.36*sin(a),0,1.29,1.42,2.5).rotation.z=a
      glow(red,2.39*cos(a),2.39*sin(a),1.34,.82,.32,.2).rotation.z=a
    }
    rim(halo,red,3.6);rim(o,trim,1.3,2.19)
    put(o,ball,red,0,0,2.34).scale.set(1.06,1.06,.6)
  }else if(kind==='engine'){
    rim(halo,gold,3.3,1);rim(halo,red,3.05,1)
    put(o,ball,red,0,0,1).scale.set(1.42,1.42,.7)
    rim(o,trim,1.48,1)
  }else if(kind==='lift'){
    box(o,gold,0,-2.1,0,6,.64,4)
    box(o,ink,0,-2.55,0,5.7,.28,3.6)
    for(const s of [-1,1]){
      for(const end of [-1,1]){
        box(o,orange,2.65*s,.1,1.62*end,.28,4.4,.29)
        box(o,gold,1.40*s,3.4,1.62*end,.21,3.75,.21,s).rotation.z=s*.78
      }
      for(const height of [-1.45,-.45,.46])box(o,steel,0,height,s*1.63,5.75,.14,.16)
      for(let i=-2;i<=2;i++)glow(ink,i,-2.1,2.02*s,.39,.62,.06).rotation.z=-.45
    }
    box(o,navy,0,4.72,0,1.74,1.14,3.61)
    glow(mint,0,4.73,1.87,1.32,.51,.09)
    for(const s of [-1,1]){
      box(o,steel,.41*s,-.91,0,.62,1.8,.64)
      box(o,ink,.41*s,-1.63,.18,.77,.4,1.15)
      box(o,orange,1.06*s,1.14,0,.55,1.86,.6).rotation.z=-s*.42
      put(o,ball,navy,1.48*s,2.1,0,true).scale.setScalar(.39)
    }
    // Padded safety jacket, crossed webbing, reflective strips and tool belt.
    put(o,ball,orange,0,.84,0,true).scale.set(.94,1.12,.69)
    for(const side of [-1,1]){
      put(o,ball,orange,side*.91,.93,0,true).scale.set(.45,.48,.44)
      put(o,ball,steel,side*.39,-.86,.34,true).scale.set(.34,.38,.18)
      box(o,navy,side*.41,1.14,.54,.2,1.21,.2).rotation.z=-side*.38
      glow(0xffd75d,side*.41,1.17,.66,.115,.99,.06).rotation.z=-side*.38
      box(o,steel,side*.68,.02,.24,.39,.41,.69)
      box(o,trim,side*1.23,1.54,0,.61,.21,.63).rotation.z=-side*.42
      box(o,ink,side*2.65,.51,1.62,.45,.44,.43)
      glow(gold,side*2.65,.51,1.85,.22,.19,.07)
      for(let j=0;j<3;j++)glow(0xffdf67,side*2.65,1.3+.31*j,1.79,.29,.13,.062)
    }
    box(o,ink,0,.14,.13,1.59,.26,1.05)
    box(o,trim,0,.14,.71,.43,.25,.11)
    box(o,ink,0,.87,-.63,1.12,1.6,.42)
    glow(mint,0,1.22,-.85,.73,.15,.03)
    box(o,trim,0,.61,0,1.67,.28,1.1)
    put(o,ball,ink,0,2.22,0,true).scale.set(.8,.9,.78)
    put(o,ball,0x78c8d2,0,2.18,.37,true).scale.set(.71,.43,.55)
    put(o,ball,gold,0,2.69,0,true).scale.set(.97,.57,.91)
    box(o,gold,0,2.58,.57,1.9,.13,1)
    box(o,ink,0,2.87,.74,.75,.54,.31)
    glow(0xfffae8,0,2.92,.92,.59,.32,.08)
    glow(0xcbfbff,-.21,2.26,.88,.45,.068,.078)
    for(const s of [-1,1]){
      box(o,ink,s*.8,2.18,0,.21,.72,.47)
      box(o,steel,s*.91,2.18,0,.14,.57,.36)
      box(o,gold,s*.49,2.97,0,.09,.14,.81)
      glow(0xf8db7c,s*2.45,-2.07,2,.65,.23,.1)
    }
    const wheels=box(o,navy,0,28,0,3.3,1.65,3.4)
    const ropes=[-1,1].map(sign=>box(o,steel,0,16,sign*1.25,.14,22,.14))
    o.userData.winch=()=>{
      const h=62.3-o.position.y
      wheels.position.y=h
      for(const rope of ropes){
        rope.position.y=(h+4.7)/2
        rope.scale.y=h-4.7
      }
    }
    o.userData.winch()
    rim(halo,mint,5)
  }else if(kind==='handle'||kind==='reader'){
    // A recessed junction under the interaction point. Keep the view down
    // the bridge clear so pilots can see the bus passing beneath them.
    const base=-6,below=24-o.position.y
    const spacer=(c,y,r,h,lit=true)=>{
      put(o,pipe,c,0,y,0,lit).scale.set(r,h,r)
    }
    spacer(steel,(below+base)/2,.56,base-below)
    for(let j=1;j<=3;j++)spacer(j===3?gold:navy,below+j*.57,1.08-j*.11,.57)
    spacer(navy,base-1,1.51,2.1)
    spacer(trim,base-.25,1.77,.38)
    spacer(mint,base+.02,1.69,.22,false)
    spacer(ink,base+.28,1.35,.36)
    spacer(blue,base+.54,.97,.2,false)
    for(let i=0;i<8;i++){
      const a=i*PI/4
      const x=sin(a),z=cos(a)
      box(o,gold,x*1.51,base-1.26,z*1.51,.69,1.38,.47).rotation.y=a
      glow(ink,x*1.78,base-1.18,z*1.78,.44,.75,.06).rotation.y=a
      glow(mint,x*1.83,base-1.18,z*1.83,.19,.47,.03).rotation.y=a
    }
    for(let i=0;i<3;i++){
      const orb=put(o,ring,i===2?mint:blue,0,base+1.22+i*.83,0)
      orb.rotation.x=PI/2;orb.scale.setScalar(1.12+i*.62)
    }
    rim(halo,mint,3.68)
  }else return false
  return true
}

// The eagle follows the falling pilot, ducks below the lines and banks
// over the road. Keep its flight path fixed in the bridge's world space.
export const messengerPath=new T.CatmullRomCurve3([
  [-44,57,-137],[-22,49,-146],[-11,41,-149],[-9,37,-154],
  [-1,33,-156],[9,38,-156],[25,53,-161],
].map(p=>new T.Vector3(...p)))

// At the north station the pilot descends under an orange-and-ivory canopy.
// Link every suspension line to the same seat so the whole rig banks together.
export function ejectPilot(own){
  const group=new T.Group(),seat=new T.Group()
  const fabric=Array.from([trim,orange,gold,steel,navy,ink,blue],color=>own(new T.MeshLambertMaterial({color,side:T.DoubleSide})))
  function piece(parent,geo,index,x=0,y=0,z=0) {
    const m=new T.Mesh(own(geo),fabric[index])
    m.position.set(x,y,z);parent.add(m)
    return m
  }
  const top=new T.Vector3(),bottom=new T.Vector3(),axis=new T.Vector3(0,1,0)
  for(let i=0;i<12;i++) {
    const a=i*PI/6
    const panel=piece(group,new T.SphereGeometry(5.2,6,10,a,PI/6,0,1.42),i%2,0,8)
    panel.scale.y=.68
    top.set(-5.13*cos(a),8.55,5.13*sin(a))
    bottom.set(top.x>0?.94:-.94,1.4,top.z>0?.65:-.65)
    const cable=piece(group,new T.CylinderGeometry(.031,.031,top.distanceTo(bottom),5),0)
    cable.position.lerpVectors(top,bottom,.5)
    cable.quaternion.setFromUnitVectors(axis,top.sub(bottom).normalize())
  }
  group.add(seat)
  piece(seat,new T.BoxGeometry(2.4,3.7,1.2),3,0,.4,.45)
  piece(seat,new T.BoxGeometry(2.44,.58,2.7),4,0,-1.2,-.26)
  piece(seat,new T.BoxGeometry(1.45,1.5,.95),1,0,.11,-.66)
  piece(seat,new T.SphereGeometry(.86,18,10),0,0,1.56,-.67)
  piece(seat,new T.SphereGeometry(.81,18,10),5,0,1.53,-.88).scale.y=.6
  piece(seat,new T.SphereGeometry(.65,18,10),6,0,1.59,-1.13).scale.y=.34
  for(const s of [-1,1]){
    piece(seat,new T.BoxGeometry(.54,1.7,.62),1,.9*s,0,-.84).rotation.x=.36
    piece(seat,new T.BoxGeometry(.67,.67,1.41),4,.5*s,-.69,-1.16)
    piece(seat,new T.BoxGeometry(.63,1.19,.61),3,.5*s,-1.48,-1.85)
    piece(seat,new T.BoxGeometry(.63,.48,.93),5,.5*s,-2,-2.03)
  }
  group.scale.setScalar(.81)
  return {group,animate(u){
    group.position.set(-6+5*u,47-20*u, -148+6*u)
    group.rotation.set(0,-.31+.38*u,.092*sin(u*11))
  }}
}
