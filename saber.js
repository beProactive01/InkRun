import * as T from 'three'
import url from './saber.bin?url'
import sections from './saber.json'
import {paint} from './ink.js'

export function install(hero,nozzle){
 const raw=Uint8Array.from(atob(url.split(',')[1]),v=>v.charCodeAt(0))
 const view=new DataView(raw.buffer)
 const geometries={},mat=paint(5)
 let offset=0
 for(const [part,[n,m]] of Object.entries(sections)){
  const g=new T.BufferGeometry(),p=[],c=[],normal=[],ao=[],index=[]
  for(let i=0;i<n;i++,offset+=13){
   for(let j=0;j<3;j++){
    p.push(view.getInt16(offset+2*j,true)/14000)
    normal.push(view.getInt8(offset+6+j)/127)
    c.push(raw[offset+9+j]/255)
   }
   ao.push(raw[offset+12]/255)
  }
  for(let i=0;i<m;i++,offset+=2)index.push(view.getUint16(offset,true))
  for(const [key,a] of Object.entries({position:p,color:c,normal,ao}))g.setAttribute(key,new T.Float32BufferAttribute(a,key==='ao'?1:3))
  // The original export includes the helmet in core and the ear pods in
  // pack. Reuse the vertex streams but give the upper shells a neck pivot.
  if(part==='core'||part==='pack'){
    const lower=[],upper=[]
    for(let i=0;i<m;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2]
      const shell=Math.min(p[3*a+1],p[3*b+1],p[3*c+1])>1.005
      const indices=shell?upper:lower
      indices.push(a,b,c)
    }
    const helmet=new T.BufferGeometry()
    for(const [key,attribute] of Object.entries(g.attributes))helmet.setAttribute(key,attribute)
    helmet.setIndex(upper)
    geometries[part+'Head']=helmet
    g.setIndex(lower)
  }else g.setIndex(index)
  geometries[part]=g
 }
 if(offset!==raw.length)throw Error('Incomplete armor mesh')
 function attach(parent,name,x,y,side=1){
  const o=new T.Mesh(geometries[name],mat)
  o.position.set(x,y,0);o.scale.x=side;parent.add(o)
  return o
 }
 const arms=[],legs=[],elbows=[],caps=[],shins=[]
 const head=new T.Group(),hips=new T.Group()
 hero.add(head,hips)
 head.position.y=1.025
 hips.position.y=-.245
 attach(head,'coreHead',0,-head.position.y)
 attach(hero,'core',0,0)
 for(let s of [-1,1]){
  attach(hero,'pack',0,0,s)
  attach(head,'packHead',0,-head.position.y,s)
  nozzle(hero,s*.229,.22,.58,.15)
  caps.push(attach(hero,'cap',s*.60,.69,s))
  const shoulder=attach(hero,'shoulder',s*.60,.69,s)
  const elbow=attach(shoulder,'glove',0,-.54)
  elbow.rotation.x=s>0?.24:.85
  arms.push(shoulder);elbows.push(elbow)
  const leg=attach(hips,'thigh',s*.238,-.29-hips.position.y,s)
  legs.push(leg)
  const shin=attach(leg,'boot',0,-.71)
  shins.push(shin)
  shin.rotation.set(s===1?-1.59:-.442,0,s===1?-.338:.143)
  nozzle(shin,0,-.862,.371,.157)
 }

 // ============================================================================
 // 4 VISUALLY DISTINCT 3D CHASSIS ARMOR KITS (Live-Swappable in 3D Hangar Bay!)
 // ============================================================================
 const kitMat = paint(0)
 const inkC = 0x1a1f2e, cerC = 0xf2e9d8, steelC = 0x5c6e82, goldC = 0xf5b828, cyanC = 0x3ef8ff, pinkC = 0xff3488, violC = 0xb85cff
 function kPart(parent, geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo
  const n = g.attributes.position.count, col = new Float32Array(n * 3)
  const r = ((hex >> 16) & 255) / 255, gr = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255
  for (let i = 0; i < col.length; i += 3) { col[i] = r; col[i + 1] = gr; col[i + 2] = b }
  g.setAttribute('color', new T.BufferAttribute(col, 3))
  const m = new T.Mesh(g, kitMat)
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.layers.set(1)
  parent.add(m); return m
 }
 function kGlow(parent, geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: hex }))
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.layers.set(1)
  parent.add(m); return m
 }

 const kits = {
  valkyrie: { body: new T.Group(), head: new T.Group(), capL: new T.Group(), capR: new T.Group() },
  interceptor: { body: new T.Group(), head: new T.Group(), capL: new T.Group(), capR: new T.Group() },
  bastion: { body: new T.Group(), head: new T.Group(), capL: new T.Group(), capR: new T.Group() },
  phantom: { body: new T.Group(), head: new T.Group(), capL: new T.Group(), capR: new T.Group() },
 }
 for (const k of Object.values(kits)) {
  hero.add(k.body); head.add(k.head); caps[0].add(k.capL); caps[1].add(k.capR)
 }

 // 1. VALKYRIE (Balanced Hero Prototype): Classic V-antenna + twin sleek dorsal tail-fins
 for (const s of [-1, 1]) {
  kPart(kits.valkyrie.body, new T.BoxGeometry(0.08, 0.72, 0.34), cerC, s * 0.36, 0.86, 0.56, -0.35, s * -0.18, s * -0.26)
  kGlow(kits.valkyrie.body, new T.BoxGeometry(0.03, 0.58, 0.06), cyanC, s * 0.36, 0.86, 0.72, -0.35, s * -0.18, s * -0.26)
  kGlow(kits.valkyrie.head, new T.BoxGeometry(0.32, 0.055, 0.045), goldC, s * 0.14, 0.42, -0.16, 0.15, 0, s * -0.42)
 }

 // 2. INTERCEPTOR (Ace High-Speed): Massive Gundam-Wing Swept Aero-Wings + Glowing Cyan Feather-Blades + Ramjets!
 for (const s of [-1, 1]) {
  // Primary swept upper wing (2.4m total wingspan!)
  kPart(kits.interceptor.body, new T.BoxGeometry(1.75, 0.12, 0.58), cerC, s * 1.18, 0.96, 0.56, -0.18, s * -0.28, s * 0.34)
  kPart(kits.interceptor.body, new T.BoxGeometry(1.35, 0.09, 0.32), inkC, s * 1.05, 0.98, 0.50, -0.18, s * -0.28, s * 0.34)
  kGlow(kits.interceptor.body, new T.BoxGeometry(1.70, 0.05, 0.12), cyanC, s * 1.24, 0.94, 0.84, -0.18, s * -0.28, s * 0.34)
  // Secondary lower swept winglet
  kPart(kits.interceptor.body, new T.BoxGeometry(1.18, 0.09, 0.38), cerC, s * 0.92, 0.48, 0.64, -0.12, s * -0.22, s * -0.24)
  kGlow(kits.interceptor.body, new T.BoxGeometry(1.08, 0.04, 0.09), cyanC, s * 0.96, 0.46, 0.82, -0.12, s * -0.22, s * -0.24)
  // Dorsal twin ramjet turbofan pods
  kPart(kits.interceptor.body, new T.CylinderGeometry(0.14, 0.17, 0.72, 10), steelC, s * 0.44, 0.84, 0.54, Math.PI * 0.42, 0, 0)
  kGlow(kits.interceptor.head, new T.BoxGeometry(0.46, 0.06, 0.05), cyanC, s * 0.22, 0.46, -0.12, -0.2, 0, s * -0.35)
 }
 kPart(kits.interceptor.head, new T.BoxGeometry(0.08, 0.28, 0.58), cerC, 0, 0.46, 0.08, -0.24, 0, 0)

 // 3. BASTION (Heavy Fortress Siege): Layered Reactive Shoulder Armor + Dual Shoulder Rail-Cannons + Heavy Reactor!
 kPart(kits.bastion.body, new T.BoxGeometry(0.92, 0.78, 0.52), steelC, 0, 0.54, 0.62)
 kPart(kits.bastion.body, new T.BoxGeometry(0.76, 0.22, 0.56), goldC, 0, 0.82, 0.62)
 for (const s of [-1, 1]) {
  // Twin Over-the-Shoulder Heavy Siege Autocannons
  kPart(kits.bastion.body, new T.BoxGeometry(0.26, 0.28, 0.74), inkC, s * 0.48, 1.18, 0.34)
  kPart(kits.bastion.body, new T.CylinderGeometry(0.055, 0.065, 1.15, 10), steelC, s * 0.48, 1.20, -0.42, Math.PI / 2, 0, 0)
  kGlow(kits.bastion.body, new T.BoxGeometry(0.08, 0.08, 0.44), goldC, s * 0.48, 1.32, 0.12)
  // Chunky reactive shoulder armor blocks (mounted on capL/capR so they follow shoulders!)
  const capG = s < 0 ? kits.bastion.capL : kits.bastion.capR
  kPart(capG, new T.BoxGeometry(0.46, 0.52, 0.62), steelC, 0.24, 0.14, 0.02, 0, 0, -0.15)
  kPart(capG, new T.BoxGeometry(0.48, 0.12, 0.65), goldC, 0.25, 0.30, 0.02, 0, 0, -0.15)
  kGlow(capG, new T.BoxGeometry(0.06, 0.36, 0.46), cyanC, 0.47, 0.12, 0.02, 0, 0, -0.15)
 }
 kPart(kits.bastion.head, new T.BoxGeometry(0.56, 0.16, 0.48), steelC, 0, 0.34, -0.04)

 // 4. PHANTOM (Cyber-Samurai Ronin): Giant Golden Kabuto Horns + Floating Plasma Mantle Wings + Twin Waist Katanas!
 for (const s of [-1, 1]) {
  // Giant golden samurai V-horns on helmet
  kGlow(kits.phantom.head, new T.BoxGeometry(0.68, 0.075, 0.055), goldC, s * 0.30, 0.48, -0.18, 0.22, s * 0.14, s * -0.52)
  // Swept obsidian-violet ninja shoulder fins + glowing magenta-cyan energy mantle blades
  kPart(kits.phantom.body, new T.BoxGeometry(0.14, 1.25, 0.36), inkC, s * 0.64, 0.95, 0.58, -0.32, s * -0.25, s * -0.55)
  kGlow(kits.phantom.body, new T.BoxGeometry(0.06, 1.55, 0.18), s < 0 ? pinkC : cyanC, s * 0.88, 1.10, 0.72, -0.36, s * -0.25, s * -0.62)
  kGlow(kits.phantom.body, new T.BoxGeometry(0.05, 1.05, 0.14), violC, s * 0.68, 0.42, 0.74, -0.18, s * -0.18, s * -0.35)
  // Dual waist-mounted spare katana scabbards
  kPart(kits.phantom.body, new T.BoxGeometry(0.07, 0.10, 1.18), inkC, s * 0.46, -0.14, 0.34, 0.28, s * 0.22, 0)
  kGlow(kits.phantom.body, new T.BoxGeometry(0.08, 0.04, 0.30), pinkC, s * 0.46, -0.02, -0.16, 0.28, s * 0.22, 0)
  const capG = s < 0 ? kits.phantom.capL : kits.phantom.capR
  kPart(capG, new T.ConeGeometry(0.14, 0.58, 4), inkC, 0.22, 0.28, 0, 0, 0, -0.65)
  kGlow(capG, new T.BoxGeometry(0.05, 0.44, 0.08), pinkC, 0.28, 0.28, 0.08, 0, 0, -0.65)
 }

 function setChassis(id = 'valkyrie') {
  const active = kits[id] ? id : 'valkyrie'
  for (const [key, groupSet] of Object.entries(kits)) {
   const show = key === active
   groupSet.body.visible = show
   groupSet.head.visible = show
   groupSet.capL.visible = show
   groupSet.capR.visible = show
  }
 }
 setChassis('valkyrie')

 return {arms,legs,elbows,caps,shins,hips,head,mat,setChassis}
}
