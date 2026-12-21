import * as T from 'three'

// The last waypoint in each district doubles as the next safe restart.
export const routes = [
  {name:'玻璃长廊',path:[
    [0,90,390],[-26,101,333],[-67,102,276],[-47,79,219],
    [8,57,162],[55,81,105],[71,114,48],
  ]},
  {name:'水母海沟',path:[
    [71,114,48],[127,141,-9],[142,118,-66],[102,86,-123],
    [39,59,-180],[-14,38,-237],[-46,48,-294],
  ]},
  {name:'断轨车库',path:[
    [-46,48,-294],[-101,67,-351],[-158,94,-408],[-172,80,-465],
    [-139,48,-522],[-77,42,-579],[-35,74,-636],
  ]},
  {name:'排水机房',path:[
    [-35,74,-636],[30,57,-693],[88,53,-750],[123,93,-807],
    [92,120,-864],[31,134,-921],[-7,106,-978],
  ]},
  {name:'北站水闸',path:[
    [-7,106,-978],[-42,83,-1035],[-86,62,-1092],[-79,103,-1149],
    [-33,139,-1206],[20,126,-1263],[36,87,-1320],
  ]},
]

import {kit,tau,V} from './sector-archive-kit.js'
import {optics,lanterns} from './sector-archive-light.js'
import {wildlife} from './sector-archive-life.js'
import {station} from './sector-archive-station.js'

const {sin,cos,PI}=Math
const ink=0x0e1a2e,navy=0x183750,steel=0x406381,silver=0x94bdc6,teal=0x267477
const brass=0xd88e44,gold=0xffb836,cream=0xffe4a2,ice=0x71fff3,red=0xe24d30
const sides=[-1,1]
const line=[routes[0].path[0],...routes.flatMap(r=>r.path.slice(1))]
function track(t) {
  const u=T.MathUtils.clamp(t,0,30)
  const i=Math.min(29,Math.floor(u))
  const p=V(...line[i]).lerp(V(...line[i+1]),u-i)
  p.z=390-t*57
  return p
}

export function buildSector(scene){
  scene.background=new T.Color(0x062947)
  scene.fog=new T.FogExp2(0x16506b,.0049)
  const sun=new T.DirectionalLight(0xffe8ba,2.1)
  sun.position.set(-36,70,25)
  scene.add(sun,new T.HemisphereLight(0xcaf9ff,0x417daf,1.58))
  const solids=new T.Group()
  scene.add(solids)
  const {opaque,glass,rays,uniforms}=optics(scene)
  const solid=kit(),art=kit(),pane=kit(),beam=kit()
  const clips=[],animate=[],lights=[]
  const light=(x,y,z,size,c)=>lights.push(x,y,z,size,c)
  let seed=196
  const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  function flush() {
    for(const [source,parent,mat] of [[solid,solids,opaque],[pane,solids,glass],[art,scene,opaque],[beam,scene,rays]]){
      source.at()
      const o=source.flush(parent,mat)
      if(!o)continue
      const g=o.geometry
      g.computeBoundingBox()
      clips.push({o,min:g.boundingBox.min.z-373,max:g.boundingBox.max.z+373})
    }
  }

  // The path is a continuous swept passage. Every longitudinal seam uses
  // the exact same cross section as its neighbour, including the glass.
  const hull=[[-58,0],[58,0],[81,12],[94,39],[94,151],[78,180],[52,192],
    [-52,192],[-78,180],[-94,151],[-94,39],[-81,12]]
  function shell(i){
    const p=track(i),q=track(i+1),zone=Math.floor(i/6)
    const section=p=>hull.map(([x,y])=>V(x+p.x,y,p.z))
    const a=section(p),b=section(q)
    const wet=zone===1||zone===3
    for(let j=0;j<a.length;j++){
      const m=(j+1)%a.length
      const face=[a[j],a[m],b[m],b[j]]
      const window=j>=2&&j<=10&&(zone<2||j===6||((j===3||j===9)&&i%3===0))
      if(window)pane.face(...face,ice)
      else solid.face(...face,j===0?steel:navy,j===0?(wet?6:4):8)
      if(j&&j!==11)art.beam(j%2?navy:steel,a[j],b[j],1.5,1.9)
    }
    for(const s of sides){
      const run=(g,c,x,y,w,d,k=0)=>{
        const cross=o=>[V(o.x+s*x-w*.5,y-d*.5,o.z),V(o.x+s*x+w*.5,y-d*.5,o.z),
          V(o.x+s*x+w*.5,y+d*.5,o.z),V(o.x+s*x-w*.5,y+d*.5,o.z)]
        g.slab(cross(q),cross(p),c,k)
      }
      run(solid,navy,67,11,27,5)
      run(art,brass,54,13,1.72,1.23,1)
      run(art,ice,53.3,12.68,.5,.74,3)
      run(art,ink,45,.68,13,1.16)
      for(const x of [41,49]){
        run(solid,steel,x,1.72,1.52,1.44)
        run(art,gold,x,2.54,1.82,.32)
        run(art,cream,x,2.74,.52,.09,2)
      }
      for(let j=0;j<8;j++){
        const a=track(i+(j+.5)/8)
        art.box(ink,a.x+s*45,1.4,a.z,13,.51,1.7)
        art.box(j%2?gold:cream,a.x+s*61,13.7,a.z,2.2,.28,2.9)
      }
      if(zone>=2){
        for(const y of [49,132]){
          run(solid,steel,90,y,7.3,3.8)
          run(art,ink,86.6,y+1.71,.86,1.4)
          run(art,brass,86.5,y-1.08,1.04,.56,1)
          const isRed=zone===2
          run(art,isRed?red:ice,86.2,y+.19,.58,.51,isRed?7:3)
          for(let j=0;j<5;j++){
            const k=i+(j+.5)/5,b=track(k)
            const x=b.x+88*s
            art.box(steel,x,y-2,b.z,5.3,5.65,2.3)
            art.box(isRed?gold:cream,x-s*3,y+.27,b.z,.75,2.53,3.52,2)
            if(j===2)light(x-s*6,y,b.z,25,isRed?0xff8131:ice)
          }
        }
        for(let j=0;j<5;j++){
          const k=i+(j+.5)/5,b=track(k)
          solid.box(ink,b.x+s*90,82,b.z,6.6,16,10.1)
          art.box(steel,b.x+s*86.7,82,b.z,.82,14,9.58)
          for(const t of [-1,1]){
            art.box(j===1||j===3?teal:cream,b.x+s*86,84,b.z+t*2.21,.77,6.8,3.9,j===1||j===3?0:2)
          }
          art.box(brass,b.x+s*86.1,77.72,b.z,.56,1.31,8.12,1)
        }
        run(art,steel,88,91,11.7,2.3)
        run(art,navy,88,72,11.7,2.3)
      } else {
        run(art,brass,91,33,1.2,2.4,1)
        run(art,brass,91,157,1.2,2.4,1)
        for(const t of [0,1]){
          art.beam(steel,V(p.x+91*s,33,p.z),V(track(i+.23).x+91*s,52,p.z-13),1.62)
          art.beam(steel,V(q.x+91*s,157,q.z),V(track(i+.77).x+91*s,138,q.z+13),1.62)
        }
      }
      run(art,navy,61,174,4.3,5)
      if(i%2===0||zone===3)run(art,cream,61,171,.67,.62,3)
      for(const x of [73,77])run(art,x===73?brass:steel,x,160,1.9,2.3,1)
      for(let j=0;j<4;j++){
        const o=track(i+j*.25)
        art.box(steel,o.x+s*62,174,o.z,7,7,2.8)
        art.box(ice,o.x+s*62,170,o.z,4,.81,1.3,3)
      }
      const post=(x,y)=>V(p.x+s*x,y,p.z)
      solid.beam(navy,post(79,10),post(92,41),6,5)
      solid.beam(navy,post(92,39),post(92,151),6,5)
      solid.beam(navy,post(92,151),post(76,179),6,5)
      art.beam(brass,post(88.7,38),post(88.7,151),1.4,1.6,1)
      art.beam(steel,post(65,174),post(50,191),3.5,3.2)
      art.beam(steel,post(0,191),post(52,191),2.1,3.23)
      art.beam(ice,post(8,189.6),post(48,189.6),.62,1.31,3)
      for(const y of [21,39,147,166]){
        art.box(steel,p.x+s*(y<30||y>160?83:90),y,p.z,11,5,10)
        art.box(cream,p.x+s*(y<30||y>160?77:84),y,p.z,1.1,1.4,7,2)
      }
      if(zone<=1||i%3===0){
        // Broken basalt columns outside the pressure wall.
        for(let j=0;j<8;j++){
          const z=p.z-random()*57,x=p.x+s*(200+random()*66)
          const r=12+random()*19,h=-8+random()*125
          art.pipe(j%2?navy:teal,V(x,-94,z),V(x+random()*12,h,z),r,5,7,r*.65)
          art.pipe(0x328d90,V(x+4,h-2,z),V(x+5,h+1,z),r*.63,5,7,r*.42)
        }
      }
    }
    if(i%2===0){
      for(let j=0;j<4;j++){
        const z=p.z-11-random()*30,x=p.x-51+random()*90,w=1+random()*5
        beam.face(V(x,188,z),V(x+w,188,z),V(x+27+w*2.1,5,z-29),V(x+26,5,z-29),0x8affff)
      }
    }
  }
  function bulkhead(t) {
    const p=track(t)
    const rim=hull.map(([x,y])=>V(p.x+x,y,p.z))
    for(let i=0;i<rim.length;i++)solid.tri(V(p.x,96,p.z),rim[i],rim[(i+1)%rim.length],navy)
  }

  // Pressure ribs use deep steel webs, bronze retaining hoops and a
  // narrow chasing guide light. Each district has its own rib profile.
  function portal(t,r,fancy=false){
    const p=track(t)
    const y=T.MathUtils.clamp(.56*p.y+42,66,124)
    solid.at(p.x,y,p.z);art.at(p.x,y,p.z)
    solid.ring(navy,0,0,0,r,6,7)
    for(const s of sides){
      art.ring(steel,0,0,3.62*s,r+1.7,2,.66,0,48)
      art.ring(brass,0,0,3.82*s,r-1.5,1.25,.85,1,48)
      art.ring(ice,0,0,3.81*s,r-2.54,.55,.8,3,48)
      const span=94-r
      solid.box(steel,s*(r+span*.5),0,0,span,12,6)
      art.box(gold,s*(r+span*.5),0,3.32,span,1.26,.66)
      solid.box(navy,s*92,94-y,0,4.7,121,5.6)
      for(const u of [0,-1,1]){
        const h=u*r*.68
        art.box(steel,s*90.8,h,0,8,8,7)
        art.box(ice,s*90.8,h,3.65,3.6,2,.76,3)
      }
      for(let j=0;j<4;j++){
        const q=s*(r+7+j*5.8)
        art.box(navy,q,0,3.61,2.35,9.61,.81)
        art.box(cream,q,0,4.08,.62,5.47,.7,2)
      }
      light(p.x+s*(r-2),y,p.z+4,19,cream)
      for(const dy of [-1,1]){
        solid.beam(navy,V(s*(r-11),dy*r*.63,0),V(s*86,dy*r*.79,0),4.1,5.2)
        art.beam(brass,V(s*(r-11),dy*r*.63,3),V(s*86,dy*r*.79,3),.84,.74,1)
      }
    }
    for(let i=0;i<16;i++){
      const a=i*tau/16
      const pt=(d,z)=>V(d*cos(a),d*sin(a),z)
      art.beam(i%4?steel:gold,pt(r-3,0),pt(r+4,0),i%4?3:7,8.3)
      art.pipe(cream,pt(r,4),pt(r,4.54),.72,2,6)
      if(fancy){
        art.ring(brass,0,0,0,r+5,.94,3,1,4,a+.046,tau/16-.092)
        art.ring(cream,0,0,1,r+7,.61,1,2,4,a+.055,tau/16-.11)
      }
    }
    solid.at();art.at()
  }
  function gallery(i){
    if(i===0||i===6||i===12||i===18||i===24||i===30)portal(i,59,true)
    if(i>=0&&i<6)portal(i+.53,63)
  }

  const place=station({solid,art,track,opaque,scene,animate,light})
  bulkhead(-.93)
  bulkhead(31)
  for(let i=-1;i<=30;i++){
    shell(i)
    gallery(i)
    place(i)
    if(i%3===2||i===30)flush()
  }
  lanterns(scene,uniforms,lights)
  wildlife(scene,track,uniforms,random)
  const former=scene.onBeforeRender
  scene.onBeforeRender=function(renderer,world,camera,...extra){
    former.call(this,renderer,world,camera,...extra)
    const z=camera.matrixWorld.elements[14]
    for(const {o,min,max} of clips)o.visible=z>=min&&z<=max
  }
  return {solids,
    update(t,index=0,progress=0){
      uniforms.clock.value=t
      uniforms.power.value=index+progress
      for(const step of animate)step(t,index,progress)
    },
    dispose(){scene.onBeforeRender=former},
  }
}

