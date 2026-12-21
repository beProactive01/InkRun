import * as T from 'three'
import {
  batch, ring, dawn, snowMaterial, steel, dark, red, brass, white, snow, pane, amber, aqua,
  GLASS, LAMP, SNOW, ICE, ROCK, BLINK, PINE,
} from './sector-pass-kit.js'

// The route follows the split glacier, crosses under the cableway and makes
// two broad turns around the observatory and the transmission array.
export const routes = [
  { name: '冰川峡谷', path: [
    [0,83,386], [-18,64,322], [-53,54,253], [-43,72,200],
    [5,88,151], [66,80,112], [101,118,55],
  ] },
  { name: '雪山缆车站', path: [
    [101,118,55], [169,163,16], [196,130,-42], [151,76,-90],
    [62,64,-96], [-13,108,-67], [-85,141,-75],
  ] },
  { name: '山顶天文台', path: [
    [-85,141,-75], [-151,184,-121], [-204,210,-189], [-253,152,-245],
    [-244,107,-314], [-182,97,-365], [-94,133,-365],
  ] },
  { name: '雷达山脊', path: [
    [-94,133,-365], [-20,159,-309], [68,194,-300], [134,162,-350],
    [118,120,-423], [46,94,-455], [-16,126,-518],
  ] },
  { name: '卫星地面站', path: [
    [-16,126,-518], [-85,164,-556], [-152,210,-608], [-173,175,-685],
    [-118,116,-738], [-35,136,-780], [40,193,-799],
  ] },
]

const { PI, abs, min, max, floor, hypot, sin, cos } = Math
const turn=2*PI
const stations=[
  // x, z, radius of the cut, floor elevation
  [-36,34,36,104], [89,-37,18,89], [270,-141,35,155],
  [-137,-248,49,125], [-63,-191,26,101],
  [54,-374,35,128], [218,-345,28,97], [-73,-455,27,111],
  [-36,-660,74,101], [112,-893,52,147], [-275,-707,37,96],
]
const path=routes.flatMap((r,i)=>r.path.slice(i?1:0))
function corridor(x,z) {
  let dist=Infinity,altitude=0
  for(let i=1;i<path.length;i++) {
    const [a,b,c]=path[i-1],[dx,dy,dz]=path[i]
    const u=dx-a,v=dz-c
    const k=min(1,max(0,((x-a)*u+(z-c)*v)/(u*u+v*v)))
    const d=(x-a-u*k)**2+(z-c-v*k)**2
    if (d<dist) {dist=d;altitude=b+(dy-b)*k}
  }
  return [Math.sqrt(dist),altitude]
}

function terrain(solids, props, material, random) {
  // The same triangular surface forms the snowbank and the collision skin.
  // Use smaller cells in the playable basin and reduce detail over the divides.
  function knots(a,b,low,high) {
    const keys=[]
    for(let p=a;p<b;p+=p<low||p>=high?33:8)keys.push(p)
    return keys
  }
  const xs=knots(-1460,1480,-400,370)
  const zs=knots(-1805,895,-970,450)
  const cols=xs.length
  const noise=(x,z)=>{
    const i=floor(x),j=floor(z)
    function hash(a,b) {
      let n=(Math.imul(a,1717173)^Math.imul(b,5000011))>>>0
      n=Math.imul(n^(n>>>13),1597334677)
      return ((n^(n>>>16))>>>0)/4294967296
    }
    x-=i;z-=j
    return (hash(i,j)*(1-x)+hash(i+1,j)*x)*(1-z)+(hash(i,j+1)*(1-x)+hash(i+1,j+1)*x)*z
  }
  function elevation(x,z) {
    const [d,y]=corridor(x,z)
    const field=noise(x*.0056,z*.0056)
    const ridge=1-abs(noise(x*.0087+28,z*.0087-5)-.52)*1.9
    const granite=noise(x*.031,z*.031)*32+noise(x*.12,z*.12)*9
    const peak=130+field*360+ridge**3*242+granite
    const wall=1.78*max(0,d-41)
    const floor=-38+granite+field*27+min(y,157)*.15
    let h=min(peak, floor+wall*(.33+field+ridge*.29))
    if(z>94)h+=min(102,max(0,d-24)*1.87)*(.45+.55*field)
    for(const [px,pz,r,base] of stations){
      const distance=hypot(x-px,z-pz)
      const f=min(1,max(0,(distance-r)/24))
      const ledge=base-2.4-(1-f)*.4
      h=h*f+ledge*(1-f)
    }
    return min(h,y-40+max(0,d-31)*1.23)
  }
  const vertices=[],indices=[],colors=[]
  for(let j=0;j<zs.length;j++)for(let i=0;i<cols;i++){
    const k=j*cols+i
    const x=xs[i],z=zs[j],y=elevation(x,z)
    vertices.push(x,y,z)
    colors.push(60,75,117,ROCK)
    if(i&&j)indices.push(k-cols-1,k-1,k-cols,k-cols,k-1,k)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('paint',new T.Uint8BufferAttribute(colors,4,false))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  solids.add(new T.Mesh(geo,material))
  // Interpolate the actual triangles rather than resampling a noisy mountain.
  function height(x,z) {
    const i=xs.findIndex(k=>k>x)-1,j=zs.findIndex(k=>k>z)-1
    const dx=(x-xs[i])/(xs[i+1]-xs[i]),dz=(z-zs[j])/(zs[j+1]-zs[j])
    const k=3*(j*cols+i)+1
    const a=vertices[k],b=vertices[k+3],c=vertices[k+3*cols],d=vertices[k+3*cols+3]
    return dx+dz<1?a+(b-a)*dx+(c-a)*dz:d+(c-d)*(1-dx)+(b-d)*(1-dz)
  }
  // Snow-loaded firs occur in clumps on sheltered shoulders.
  for(let j=0;j<125;j++) {
    const cx=random(-407,410),cz=random(-925,487)
    for(let i=0;i<10;i++) {
      const x=cx+random(-29,29),z=cz+random(-27,27),y=height(x,z)
      if(y<11 || y>126 || stations.some(([a,b,r])=>hypot(x-a,z-b)<r+4))continue
      const h=random(7,18)
      for(let row=0;row<3;row++) {
        const bottom=y+h*(row*.234-.078)
        const base=h*(.235-row*.042)
        const a=ring(x,bottom,z,base,6,j)
        const b=ring(x,bottom+h*.07,z,base*.86,6,j)
        const top=[x,bottom+h*.57,z]
        props.join(a,b,0x203853,PINE)
        for(let k=0;k<6;k++)props.triangle(b[k],top,b[(k+1)%6],0xc3daf5,SNOW)
      }
    }
  }
  return height
}

function iceGate(solid,decor,height,random) {
  // A slumped ice arch right over the first bend. The lower lip leaves room
  // to climb through it. The outer band has a sharp white lip of blown snow.
  let prior
  const cx=-39,cz=282
  for(let i=0;i<=24;i++) {
    const u=i/24*PI
    const depth=22+6*sin(u*4)+random(-2,2)
    const cross=Array.from({length:12},(_,k)=>{
      const v=turn*k/12
      const r=(21+3.6*sin(5*u)+random(-2.5,2.5))*cos(v)
      return [cx+(80+r)*cos(u)+7*sin(3*u),-15+(153+r)*sin(u),cz+depth*sin(v)+8*cos(4*u)]
    })
    if(prior)for(let k=0;k<12;k++) {
      const n=(k+1)%12
      const top=k<2||k>=10
      solid.wall(prior[k],prior[n],cross[n],cross[k],top?snow:0x49bddb,top?SNOW:ICE)
    }
    prior=cross
    if(i<6||i>18)continue
    const [x,y,z]=cross[5]
    for(let j=0;j<5;j++) {
      const xx=x+random(-4,4), zz=z+random(-4,4), length=random(6,21)
      solid.rod([xx,y+5,zz],[xx-1,y-length,zz+.5],random(1,3.5),0x89defa,ICE,5,.08)
    }
  }
  for(const [cx,cz,sgn,h] of [[-108,216,-1,128],[45,213,1,139],[96,170,1,96],[-82,100,-1,105],[-112,331,-1,99],[77,352,1,113]]){
    for(let i=0;i<18;i++){
      const z=cz+(i-8.5)*2.8
      const x=cx+random(-7,7)
      const y=height(x,z)
      const top=max(y+7,h+random(-13,18)-abs(i-8.5)*1.25)
      const lateral=random(3,8)*sgn
      const low=ring(x,y-9,z,7,6)
      const mid=ring(x+lateral,top-10,z,random(4.4,8),6)
      const cap=ring(x+lateral*1.36,top,z,random(2.5,5.7),6)
      solid.join(low,mid,i%3?0x55bce4:0x4aa3d1,ICE)
      solid.join(mid,cap,0x86daef,ICE)
      solid.cap(cap,white,SNOW)
      if(i%3===1)decor.rod([x,top-6,z],[x-sgn,top-random(13,34),z],2.5,0xc8f5fd,ICE,6,.2)
    }
  }
}

// A retaining wall, a heated gallery with glass windows, and an outboard
// catwalk. The trim is decorative; the actual retaining walls and roof are solid.
function platform(solid,trim,[x,z,r,y],count=36) {
  const k=r*.98
  solid.drum(x,(y-31)*.5,z,k,y+31,steel,0,count,k*.93)
  solid.drum(x,y-.3,z,k,1,dark,0,count)
  solid.drum(x,y+.32,z,k*.992,.38,snow,SNOW,count)
  for(let i=0;i<count;i++){
    const a=(i+.5)*turn/count
    const at=(w,h,u=0)=>[x+sin(a)*w+cos(a)*u,y+h,z+cos(a)*w-sin(a)*u]
    const w=k*turn/count
    trim.block(...at(k*.94,-3.6),w*.93,4.5,.5,i%6===0?red:pane,i%6===0?0:GLASS,a)
    for(const s of [-1,1]){
      trim.block(...at(k*.95,-3.1,s*w*.23),w*.38,1.22,.37,i%5?amber:steel,i%5?LAMP:0,a)
    }
    if(i%3===0) {
      trim.block(...at(k*.96,-5),.88,10,1.85,red,0,a)
      trim.block(...at(k*.97,1.32),.32,1.78,.32,steel)
      trim.block(...at(k*.97,2.41),.41,.43,.41,amber,LAMP)
    }
  }
}

function lodge(solid,b,x,y,z,w,d,h) {
  solid.block(x,y+h*.5,z,w,h,d,steel)
  solid.block(x,y+h+.9,z,w+1.6,1.8,d+1.6,red)
  solid.block(x,y+h+2,z,w+1.9,.65,d+1.9,snow,SNOW)
  for(const s of [-1,1]){
    b.block(x,y+h*.6,z+s*(d*.5+.12),w*.95,h*.51,.44,dark)
    for(let i=0;i<6;i++){
      const px=x+(i-2.5)*w*.15
      b.block(px,y+h*.6,z+s*(d*.5+.42),w*.134,h*.31,.35,i===1?pane:amber,i===1?GLASS:LAMP)
    }
    b.block(x+s*(w*.5+.22),y+h*.55,z,.52,h*.72,d*.84,pane,GLASS)
    for(let j=-2;j<=2;j++)b.block(x+s*(w*.5+.49),y+h*.55,z+d*j*.16,.38,h*.27,d*.132,amber,LAMP)
    b.block(x+s*.42*w,y+h+3.1,z-d*.18,1.6,3,1.6,dark)
  }
}

function cableway(scene,solid,b,material,motion) {
  const a=stations[0],m=stations[1],c=stations[2]
  const top=[148,177,198],yaw=Math.atan2(c[0]-a[0],c[1]-a[1])
  const ac=cos(yaw),as=sin(yaw)
  function truss(x,y,z,h,w,t) {
    const levels=Math.ceil(h/12)
    const pt=(i,s,k)=>[x+s*(w+(t-w)*i/levels),y+i*h/levels,z+k*(w+(t-w)*i/levels)]
    for(let i=0;i<levels;i++)for(const s of [-1,1])for(const k of [-1,1]) {
      solid.rod(pt(i,s,k),pt(i+1,s,k),1,red,0,6)
      const corner=s===k?[s,-k]:[-s,k]
      b.rod(pt(i,s,k),pt(i,...corner),.53,white)
      b.rod(pt(i,s,k),pt(i+1,...corner),.36,steel)
      b.rod(pt(i+1,s,k),pt(i,...corner),.36,steel)
    }
    solid.block(x,y+h,z,32,2.7,9,red,0,yaw)
    b.block(x,y+h+1.55,z,32.6,.68,9.3,snow,SNOW,yaw)
    for(const s of [-1,1]) {
      b.drum(x+s*ac*14,y+h+3,z-s*as*14,.49,2.17,steel)
      b.drum(x+s*ac*14,y+h+4.3,z-s*as*14,.62,.73,amber,BLINK)
    }
  }
  for(const [j,pad] of [a,m,c].entries()){
    const [x,z,r,y]=pad
    platform(solid,b,pad,24)
    const tower=j===1
    if(!tower) {
      lodge(solid,b,x,y,z,42,26,18)
      for(let k=0;k<3;k++)b.block(x-12+12*k,y+21.8,z-2,7,3.3,5,dark)
    }
    truss(x,y+(tower?0:20),z,top[j]-y-(tower?0:20),tower?7:13,5.2)
  }
  // Both directions share the same two catenaries. Cabin positions are
  // evaluated from the exact same sag function as the suspended cables.
  const route=[a,m,c]
  function point(u,lane,out) {
    const j=u>=1?1:0,q=u-j
    const [x,z]=route[j],[x1,z1]=route[j+1]
    return out.set(x+(x1-x)*q+ac*lane,top[j]+(top[j+1]-top[j])*q-4*q*(1-q)*(j?26:18),z+(z1-z)*q-as*lane)
  }
  for(const s of [-1,1])for(const gap of [-.82,.82]) {
    const p=new T.Vector3()
    let last=point(0,s*9+gap,p).toArray()
    for(let j=1;j<=48;j++){
      const next=point(j/24,s*9+gap,p).toArray()
      b.rod(last,next,.135,dark,0,4)
      last=next
    }
  }
  const car=batch()
  car.block(0,-10,0,8.4,7.8,11.4,red)
  car.block(0,-9.36,0,8.55,4.1,11.5,dark)
  car.block(0,-6.13,0,8.69,.81,11.64,white,SNOW)
  car.block(0,-13.92,0,7.9,.55,10.65,steel)
  for(const s of [-1,1]){
    for(let j=-1;j<=1;j++)car.block(s*4.33,-9.23,j*3.54,.21,3.18,3.07,amber,LAMP)
    for(const k of [-1,1]){
      car.block(k*1.99,-9.23,s*5.81,3.48,3.18,.18,pane,GLASS)
      car.block(k*3.08,-12.57,s*5.8,.9,.46,.27,aqua,LAMP)
      car.rod([s*2.92,-6,k*4],[s*.72,-.27,k*1.23],.25,steel)
    }
    car.block(s*.77,-.32,0,1,.85,3.8,brass)
  }
  const model=car.mesh(material)
  for(let i=0;i<8;i++){
    const car=model.clone()
    car.rotation.y=yaw
    scene.add(car)
    motion.push(t=>{
      const u=(t*.069+i*.5)%4
      point(u>2?4-u:u,u>2?-9:9,car.position)
      car.rotation.z=.027*sin(t*1.7+i*13)
    })
  }
}

function observatory(solid,b,x,z,floor,r,heading){
  const y=floor+r*.72
  const axis=(angle,radius,h)=>[x+sin(angle)*radius,y+h,z+cos(angle)*radius]
  solid.drum(x,(floor+y)*.5,z,r*.95,y-floor,white,0,40)
  for(const [dy,color,kind] of [[0,red,0],[-r*.14,pane,GLASS],[-r*.34,dark,0],[-r*.44,red,0]]) {
    b.drum(x,y+dy,z,r*.993,r*.109,color,kind,40)
  }
  for(let i=0;i<36;i++){
    const a=turn*i/36
    b.block(...axis(a,.957*r,-r*.35),r*.115,r*.057,.76,i%6?amber:steel,i%6?LAMP:0,a)
    if(i%3===0)b.block(...axis(a,r*.98,-r*.475),r*.036,.48*r,r*.056,steel,0,a)
  }
  // The slit in the dome continues all the way to the zenith. An optical
  // telescope is visible above the taller ridge even on the next approach.
  const center=[x,y,z],bands=16,sectors=48
  function panel(i,j,k=1) {
    const h=i*PI*.5/bands
    return axis(heading+j*turn/sectors,k*r*cos(h),k*r*sin(h))
  }
  for(let i=0;i<bands;i++)for(let j=0;j<sectors;j++){
    const slot=j<2||j>=sectors-2
    const k=slot?.88:1
    const base=slot?dark:j%4===0?0xe4e3d2:0xb4c7e4
    solid.wall(panel(i,j,k),panel(i,j+1,k),panel(i+1,j+1,k),panel(i+1,j,k),base)
    if(slot)continue
    if(j%4===0||j===2||j===sectors-3){
      const angle=j===sectors-3?j+1:j
      const edge=angle===2||angle===sectors-2
      b.rod(panel(i,angle),panel(i+1,angle),edge?r*.036:r*.008,edge?red:steel,0,5)
    }
    if(i%5===2)b.rod(panel(i,j),panel(i,j+1),r*.007,steel,0,4)
  }
  const tip=d=>axis(heading,r*.78*d,r*.626*d)
  solid.rod(center,tip(1.44),r*.163,dark,0,24)
  for(const [d,e,rad,color] of [[.90,1.22,.182,white],[1.15,1.22,.199,red],[1.24,1.42,.214,steel],[1.42,1.46,.213,brass]]){
    b.rod(tip(d),tip(e),r*rad,color,0,24)
  }
  b.rod(tip(1.46),tip(1.472),r*.188,0x177ca9,GLASS,24)
  b.rod(tip(1.473),tip(1.478),r*.14,aqua,LAMP,24)
  b.rod(tip(1.478),tip(1.482),r*.112,0x2c6287,GLASS,24)
}

function mast(solid,b,x,y,z,h) {
  const base=h*.068,n=Math.ceil(h/10)
  const pt=(i,j)=>[x+base*(1-.86*i/n)*cos(j*turn/3),y+h*i/n,z+base*(1-.86*i/n)*sin(j*turn/3)]
  for(let i=0;i<n;i++)for(let j=0;j<3;j++){
    const color=i%3===1?white:red
    solid.rod(pt(i,j),pt(i+1,j),.46,color)
    b.rod(pt(i,j),pt(i,j+1),.3,color)
    b.rod(pt(i,j),pt(i+1,j+1),.25,color)
  }
  for(const s of [-1,1]){
    b.block(x+s*3.5,y+h*.75,z,2.4,12,1.9,white)
    b.block(x+s*2,y+h*.75,z,4.1,2,1.1,dark)
  }
  b.drum(x,y+h,z,1.05,1.62,amber,BLINK)
}

// A reversible motor drives the rotating rectangular aerial. Bake the turntable
// axis into its parent so that it can share the game's spinning-mesh BVH.
function scanner(solids,solid,b,material,motion,[x,z,r,y],phase) {
  const pivot=y+1.58*r
  solid.drum(x,y+.38*r,z,r*.53,.76*r,white,0,12,r*.27)
  solid.drum(x,y+.85*r,z,r*.46,.28*r,steel,0,16)
  solid.drum(x,y+r,z,r*.48,.05*r,snow,SNOW,16)
  solid.drum(x,y+1.15*r,z,r*.2,.36*r,dark,0,16)
  b.drum(x,y+.26*r,z,r*.454,.13*r,red,0,12,r*.405)
  for(let i=0;i<16;i++) {
    const a=turn*(i+.5)/16
    b.block(x+sin(a)*r*.456,y+.88*r,z+cos(a)*r*.456,r*.16,r*.095,.42,i%5?amber:pane,i%5?LAMP:GLASS,a)
  }
  const a=batch()
  for(const s of [-1,1]) {
    a.rod([0,-r*.42,0],[s*r*.5,-r*.19,0],r*.044,red)
    a.block(0,s*r*.307,0,1.92*r,.041*r,.14*r,red)
    a.block(.924*r*s,0,0,.05*r,.614*r,.14*r,red)
    a.drum(.92*r*s,.347*r,0,.023*r,.05*r,amber,BLINK)
    for(let i=0;i<12;i++) {
      const u=(i-5.5)*.15*r
      a.block(u,0,s*.029*r,r*.143,r*.574,r*.039,steel)
      for(let j=-2;j<=2;j++) {
        a.block(u,j*r*.11,s*.055*r,.122*r,r*.073,.019*r,s>0?(i%4===2?aqua:0x188fb1):pane,s>0?LAMP:GLASS)
      }
      if(s<0) {
        a.rod([u-r*.075,-.272*r,s*.09*r],[u+r*.075,.272*r,s*.09*r],r*.014,white)
      }
    }
  }
  const rotor=a.mesh(material)
  rotor.geometry.rotateX(PI/2)
  rotor.userData.windRotor=true
  const arm=new T.Group()
  arm.rotation.x=-PI/2
  arm.position.set(x,pivot,z)
  arm.add(rotor)
  solids.add(arm)
  motion.push(t=>{rotor.rotation.z=phase+t*(phase?.47:-.38)})
}

// Each antenna has a faceted paraboloid with radial ribs and a feed suspended
// at its focus. Only the signal pulse moves, keeping the collision mesh exact.
function antenna(scene,solids,solid,b,material,motion,[x,z,,y],r,aim,main=false) {
  const pivot=y+.82*r
  solid.drum(x,y+.12*r,z,r*.47,r*.24,steel,0,24,r*.42)
  solid.drum(x,y+.37*r,z,r*.34,r*.42,white,0,12,r*.185)
  solid.drum(x,y+.65*r,z,r*.185,r*.36,dark,0,24)
  b.drum(x,y+.234*r,z,r*.443,r*.037,red,0,24)
  b.drum(x,y+.132*r,z,r*.45,r*.043,amber,LAMP,24)
  b.drum(x,y+.559*r,z,r*.222,r*.08,red,0,24)
  const d=batch(),sectors=main?48:32
  const pt=(j,k,offset=0)=>{
    const a=turn*j/sectors
    return [r*k*cos(a),r*(.33*k*k+offset),r*k*sin(a)]
  }
  const focus=[0,r*.758,0]
  d.drum(0,0,0,.165*r,.055*r,steel,0,24)
  d.drum(0,r*.06,0,.098*r,.08*r,red,0,16,.056*r)
  for(let j=0;j<sectors;j++) {
    for(let band=1;band<7;band++) {
      const u=band/7,v=(band+1)/7
      const color=(j+band*3)%7===2?0xb1c5d8:(j%4===1?0xc8d7eb:0xe4edf8)
      d.wall(pt(j,u),pt(j+1,u),pt(j+1,v),pt(j,v),color)
      d.rod(pt(j,u),pt(j,v),.0027*r,steel,0,4)
      if(band%2===0)d.rod(pt(j,u),pt(j+1,u),.0027*r,steel,0,4)
    }
    d.wall(pt(j,1),pt(j+1,1),pt(j+1,1,-.039),pt(j,1,-.039),j%8<4?white:red)
    d.rod(pt(j,1),pt(j+1,1),.009*r,white)
    if(j%4===0) {
      d.rod(pt(j,1,-.016),pt(j,.073,-.12),.016*r,steel)
      for(let i=2;i<7;i++){
        const u=i/7
        d.rod(pt(j,u),pt(j,u,-.09),r*.008,dark)
        d.rod(pt(j,u,-.09),pt(j,u+1/7),r*.007,steel)
      }
      d.rod(pt(j,.714,-.09),pt(j+4,.714,-.09),r*.011,red)
    }
    if(j%(sectors/4)===0) {
      for(const s of [-1,1])d.rod(pt(j+s,.865),focus,.013*r,steel,0,6)
      d.drum(...pt(j,1,.014),.014*r,.031*r,amber,BLINK)
    }
  }
  d.drum(...focus,r*.058,r*.138,brass)
  d.drum(0,.82*r,0,r*.072,r*.056,red)
  d.drum(0,.857*r,0,r*.061,r*.026,aqua,LAMP)
  const body=d.mesh(material)
  const dir=new T.Vector3(...aim).normalize()
  body.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir)
  body.position.set(x,pivot,z)
  solids.add(body)
  if(!main)return
  const wave=new T.Mesh(new T.RingGeometry(.984,1,96),new T.MeshBasicMaterial({
    transparent:true,color:0x95ebff,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  }))
  wave.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),dir)
  scene.add(wave)
  motion.push((t,index,progress)=>{
    wave.visible=index===4
    const f=(t*.47)%1
    wave.position.copy(body.position).addScaledVector(dir,r*(.87+f*1.7))
    wave.scale.setScalar(r*(.08+f*.88))
    wave.material.opacity=sin(PI*f)*(.32+.38*progress)
  })
}

export function buildSector(scene) {
  let seed=3872132
  const random=(a,b)=>a+(b-a)*((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const clock={value:0},material=snowMaterial(clock),solids=new T.Group()
  const solid=batch(),b=batch(),motion=[]
  scene.add(solids)
  dawn(scene,clock)
  const height=terrain(solids,b,material,random)
  iceGate(solid,b,height,random)
  cableway(scene,solid,b,material,motion)
  for(const pad of stations.slice(3))platform(solid,b,pad)
  observatory(solid,b,-137,-248,125,35,-.59)
  observatory(solid,b,-63,-191,101,17,.28)
  mast(solid,b,-107,125,-270,94)
  scanner(solids,solid,b,material,motion,stations[5],0)
  scanner(solids,solid,b,material,motion,stations[6],1.2)
  mast(solid,b,-78,111,-459,77)
  lodge(solid,b,-64,111,-445,18,13,9)
  antenna(scene,solids,solid,b,material,motion,stations[8],66,[-.6,.6,.47],true)
  antenna(scene,solids,solid,b,material,motion,stations[9],46,[-.62,.59,.35])
  antenna(scene,solids,solid,b,material,motion,stations[10],33,[.55,.63,.42])
  solids.add(solid.mesh(material))
  scene.add(b.mesh(material))
  function update(t,index=0,progress=0){
    clock.value=t
    for(const fn of motion)fn(t,index,progress)
  }
  update(0)
  return {solids,update}
}
