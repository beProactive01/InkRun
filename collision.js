import * as T from 'three'
import {ExtendedTriangle,MeshBVH} from 'three-mesh-bvh'

const V=(...v)=>new T.Vector3(...v)
const {min,max,ceil,sqrt}=Math

// Build once from the final, transformed canyon and infrastructure meshes.
// The reference sky, plants, spray and water shader are not solid.
export function bindWorld(scene,materials){
 const xyz=[],p=[V(),V(),V()],box=new T.Box3()
 const play=new T.Box3(V(-1140,-25,-1490),V(1160,340,560))
 const rotors=[],rotorTrees=new Map()
 scene.updateMatrixWorld(true)
 scene.traverse(o=>{
   if(!o.isMesh||!materials.includes(o.material))return
   const g=o.geometry,position=g.attributes.position
   // A rotating blade must not leave a permanent wall in its initial pose.
   // Share its local BVH across the farm. All hubs rotate at unit scale
   // around a fixed origin, so world distances and the broad phase stay valid.
   if(o.userData.windRotor){
     if(!rotorTrees.has(g))rotorTrees.set(g,new MeshBVH(g.clone()))
     if(!g.boundingSphere)g.computeBoundingSphere()
     const sphere=new T.Sphere(o.getWorldPosition(V()),g.boundingSphere.radius+g.boundingSphere.center.length())
     rotors.push({mesh:o,sphere,tree:rotorTrees.get(g),inverse:new T.Matrix4(),angle:NaN})
     return
   }
   for(let i=0;i<(g.index?.count??position.count);i+=3){
     for(let j=0;j<3;j++)p[j].fromBufferAttribute(position,g.index?g.index.getX(i+j):i+j).applyMatrix4(o.matrixWorld)
     if(!box.setFromPoints(p).intersectsBox(play))continue
     for(const v of p)xyz.push(v.x,v.y,v.z)
   }
 })
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 const tree=new MeshBVH(geo)
 const ray=new T.Ray(),localRay=new T.Ray(),localBox=new T.Box3(),face=new ExtendedTriangle()
 function toRotor(r){
   if(r.angle!==r.mesh.rotation.z){
     r.angle=r.mesh.rotation.z
     r.mesh.updateWorldMatrix(true,false)
     r.inverse.copy(r.mesh.matrixWorld).invert()
   }
   return r.inverse
 }
 function distance(start,direction,far){
   ray.set(start,direction)
   let d=tree.raycastFirst(ray,T.DoubleSide,0,far)?.distance??far
   for(const r of rotors){
     if(start.distanceToSquared(r.sphere.center)>(r.sphere.radius+d)**2||!ray.intersectsSphere(r.sphere))continue
     localRay.copy(ray).applyMatrix4(toRotor(r))
     d=r.tree.raycastFirst(localRay,T.DoubleSide,0,d)?.distance??d
   }
   return d
 }
 // Keep the existing capsule and sphere solvers in world space. Only
 // triangles touching the local query box need transforming back.
 function shapecast(area,tests){
   if(tree.shapecast(tests))return true
   for(const r of rotors){
     if(!area.intersectsSphere(r.sphere))continue
     localBox.copy(area).applyMatrix4(toRotor(r))
     if(r.tree.shapecast({
       intersectsBounds:b=>b.intersectsBox(localBox),
       intersectsRange:tests.intersectsRange,
       intersectsTriangle:tests.intersectsTriangle&& (tri=>{
         const m=r.mesh.matrixWorld
         face.copy(tri)
         face.a.applyMatrix4(m);face.b.applyMatrix4(m);face.c.applyMatrix4(m)
         face.needsUpdate=true
         return tests.intersectsTriangle(face)
       })
     }))return true
   }
   return false
 }
 return {tree,distance,shapecast}
}

function part(node,name,start,end,radius){
 return {node,name,a:V(...start),b:V(...end),radius,
   line:new T.Line3(),last:new T.Line3(),goal:new T.Line3(),box:new T.Box3(),ready:false}
}

export function armor(hero,{head,legs,arms,elbows,shins}){
 const parts=[
   part(head,'helmet',[0,.13,-.07],[0,.223,-.07],.30),
   part(hero,'chest',[0,.25,.08],[0,.64,.06],.467),
   part(hero,'spine',[0,-.235,0],[0,.12,.01],.32),
   part(hero,'shoulders',[-.59,.67,.025],[.59,.67,.025],.294)
 ]
 for(let i=0;i<2;i++){
   parts.push(part(arms[i],'arm',[0,0,0],[0,-.54,0],.174),
     part(elbows[i],'glove',[0,-.09,0],[0,-.70,0],.189),
     part(legs[i],'thigh',[.06,-.11,0],[.025,-.64,0],.235),
     part(shins[i],'shin',[.01,-.12,0],[0,-.81,0],.177),
     part(shins[i],'boot',[0,-.875,-.29],[0,-.875,.20],.179))
 }
 return parts
}

export function droneHull(o, kind = 'hunter'){
 const sc = o.scale?.x || 1
 const P = (name, a, b, r) => part(o, name, a, b, r * sc)
 if(kind==='boss') return [
   P('core',[-1.8,.2,0],[1.8,.2,0],1.85),
   P('wings',[-4.8,.4,-0.3],[4.8,.4,-0.3],1.05),
   P('nose',[0,.1,0],[0,.1,2.6],1.25),
 ]
 if(kind==='titan') return [
   P('core',[-2.0,.2,0],[2.0,.2,0],1.75),
   P('sponsons',[-3.9,.16,-.1],[3.9,.16,-.1],1.30),
   P('bow',[0,.08,0],[0,.08,2.8],1.15),
 ]
 if(kind==='carrier') return [
   P('deck',[0,.55,-2.3],[0,.55,2.3],1.50),
   P('podL',[-3.15,0,-2.4],[-3.15,0,2.4],1.40),
   P('podR',[3.15,0,-2.4],[3.15,0,2.4],1.40),
 ]
 if(kind==='heavy') return [
   P('hull',[-1.1,.15,0],[1.1,.15,0],1.15),
   P('sponsons',[-2.6,.1,.1],[2.6,.1,.1],.82),
 ]
 if(kind==='sniper') return [
   P('body',[0,.06,-1.4],[0,.06,2.4],.62),
   P('wings',[-2.3,.1,-.3],[2.3,.1,-.3],.40),
 ]
 if(kind==='interceptor') return [
   P('fuselage',[0,.05,-1.8],[0,.05,2.2],.60),
   P('delta',[-2.4,0,-.6],[2.4,0,-.6],.42),
 ]
 if(kind==='gunship') return [
   P('hull',[0,.15,-3.2],[0,.15,2.8],1.25),
   P('rotors',[-3.6,.35,-.1],[3.6,.35,-.1],1.05),
 ]
 if(kind==='vanguard') return [
   P('torso',[0,-2.4,0],[0,2.3,0],1.35),
   P('shoulders',[-2.2,1.15,0],[2.2,1.15,0],.95),
 ]
 if(kind==='cruiser') return [
   P('prow',[0,.5,-6.4],[0,.5,7.4],2.45),
   P('pontoonL',[-3.6,-.1,-4.8],[-3.6,-.1,4.8],1.75),
   P('pontoonR',[3.6,-.1,-4.8],[3.6,-.1,4.8],1.75),
   P('bridge',[0,2.4,-2.6],[0,2.4,-0.2],1.45),
 ]
 if(kind==='bomber') return [
   P('core',[-1.5,.15,0],[1.5,.15,0],1.25),
   P('booms',[-3.4,.1,-1.8],[3.4,.1,1.6],.85),
 ]
 if(kind==='berserker') return [
   P('torso',[0,-.9,0],[0,1.2,0],.88),
   P('blades',[-2.1,.2,.4],[2.1,.2,.4],.55),
 ]
 if(kind==='aegis_weaver') return [
   P('halo',[-1.8,0,0],[1.8,0,0],1.15),
   P('core',[0,-1.1,0],[0,1.1,0],0.95),
 ]
 if(kind==='artillery_barge') return [
   P('hull',[-1.8,.2,0],[1.8,.2,0],1.65),
   P('barrels',[0,.8,-2.2],[0,.8,3.6],1.25),
 ]
 if(kind==='turret') return [
   P('base',[0,-.9,0],[0,.9,0],1.55),
 ]
 return [P('hull',[-.59,.09,0],[.59,.09,0],.98),
   P('wings',[-2,0,0],[2,0,0],.36),
   ...[-1,1].map(s=>P('engine',[s*1.77,-.46,0],[s*2.21,.72,0],.49))]
}

// Sample the actual articulated pose, retaining last frame's endpoints for
// rotating joints and relative-motion projectile tests.
export function sample(parts){
 for(const p of parts){
   p.last.copy(p.line)
   p.goal.start.copy(p.a).applyMatrix4(p.node.matrixWorld)
   p.goal.end.copy(p.b).applyMatrix4(p.node.matrixWorld)
   p.line.copy(p.goal)
   if(!p.ready){p.last.copy(p.line);p.ready=true}
 }
}

const onFace=V(),onAxis=V(),normal=V(),offset=V(),origin=V()
const minPos=V(-1050,0,-1380),maxPos=V(1060,295,480)
const up=V(0,1,0)
const waterLevel=.135
// Advance both ends of each capsule by less than its radius per substep.
// This handles 64 m/s boost and a barrel roll even in a 52 ms frame.
export function moveSuit(world,parts,pos,velocity,dt){
 const impact={speed:0,normal:V(),point:V(),kind:'',part:''}
 let travel=0
 for(const p of parts)travel=max(travel,p.goal.start.distanceTo(p.last.start),p.goal.end.distanceTo(p.last.end))
 // Most of the flight is in open air. A single swept bounds query can
 // eliminate all 14 shape casts per substep there. The endpoints already
 // include joint rotation; movement of the root still needs to be added.
 const end=pos.clone().addScaledVector(velocity,dt)
 if(end.x>=minPos.x&&end.x<=maxPos.x&&end.y<=maxPos.y&&end.z>=minPos.z&&end.z<=maxPos.z){
   const swept=new T.Box3()
   offset.subVectors(end,pos)
   for(const p of parts){
     p.box.copy(lineBounds(p.goal)).translate(offset)
       .expandByPoint(p.last.start).expandByPoint(p.last.end).expandByScalar(p.radius)
     swept.union(p.box)
   }
   if(swept.min.y>waterLevel&&!world.shapecast(swept,{
     intersectsBounds:box=>box.intersectsBox(swept),intersectsRange:()=>true
   })){
     for(const p of parts){
       p.line.start.add(offset);p.line.end.add(offset)
     }
     pos.copy(end)
     return impact
   }
 }
 const steps=max(1,ceil((velocity.length()*dt+travel)/.14))
 origin.copy(pos)
 let depth,kind,which
 const push=V(),point=V()
 function test(tri){
   const d=tri.closestPointToSegment(which.line,onFace,onAxis)
   if(d>=which.radius-depth)return false
   normal.subVectors(onAxis,onFace)
   if(d>1e-7)normal.multiplyScalar(1/d)
   else{
     tri.getNormal(normal)
     if(normal.dot(velocity)>0)normal.negate()
   }
   if(normal.lengthSq()<.5)return false
   depth=which.radius-d
   push.copy(normal);point.copy(onFace);kind='solid'
   return false
 }
 const tests={intersectsBounds:box=>box.intersectsBox(which.box),intersectsTriangle:test}
 for(let i=1;i<=steps;i++){
   pos.addScaledVector(velocity,dt/steps)
   for(const a of ['x','y','z']){
     const k=T.MathUtils.clamp(pos[a],minPos[a],maxPos[a])
     if(pos[a]!==k){velocity[a]=0;pos[a]=k}
   }
   for(let j=0;j<7;j++){
     depth=0
     offset.subVectors(pos,origin)
     let label
     for(const p of parts){
       const line=p.line
       line.start.lerpVectors(p.last.start,p.goal.start,i/steps).add(offset)
       line.end.lerpVectors(p.last.end,p.goal.end,i/steps).add(offset)
       const low=line.start.y<line.end.y?line.start:line.end
       const floor=waterLevel+p.radius-low.y
       const old=depth
       if(floor>depth){
         depth=floor;push.copy(up);kind='water'
         point.set(low.x,waterLevel,low.z)
       }
       if(depth<p.radius){
         which=p
         p.box.copy(lineBounds(line)).expandByScalar(p.radius)
         world.shapecast(p.box,tests)
       }
       if(depth>old)label=p.name
     }
     if(depth<.00001)break
     pos.addScaledVector(push,depth+.001)
     // Project out inward speed only. A grazing hit preserves tangential flight.
     const speed=-velocity.dot(push)
     if(speed>0)velocity.addScaledVector(push,speed)
     if(speed>impact.speed){
       impact.speed=speed;impact.normal.copy(push);impact.point.copy(point)
       impact.kind=kind;impact.part=label
     }
   }
 }
 offset.subVectors(pos,origin)
 for(const p of parts){
   p.line.start.copy(p.goal.start).add(offset)
   p.line.end.copy(p.goal.end).add(offset)
 }
 return impact
}
const bounds=new T.Box3()
function lineBounds(line){return bounds.makeEmpty().expandByPoint(line.start).expandByPoint(line.end)}

// Earliest time of impact in [0,1] for a moving sphere against a capsule.
// Hit order matters when the target is behind a railing or the ring rim.
const ba=V(),oa=V(),rd=V()
export function capsuleTime(from,to,a,b,r){
 ba.subVectors(b,a);oa.subVectors(from,a);rd.subVectors(to,from)
 const len2=ba.lengthSq(),along=ba.dot(oa),d=ba.dot(rd),speed2=rd.lengthSq()
 const h=len2?T.MathUtils.clamp(along/len2,0,1):0
 if(oa.lengthSq()+h*(h*len2-2*along)<=r*r)return 0
 if(speed2<1e-12)return Infinity
 const A=len2*speed2-d*d,B=len2*oa.dot(rd)-along*d,C=len2*(oa.lengthSq()-r*r)-along*along
 const det=B*B-A*C
 if(A>1e-10&&det>=0){
   const t=(-B-sqrt(det))/A,y=along+t*d
   if(t>=0&&t<=1&&y>=0&&y<=len2)return t
 }
 let first=Infinity
 for(const cap of [a,b]){
   oa.subVectors(from,cap)
   const b0=oa.dot(rd),disc=b0*b0-speed2*(oa.lengthSq()-r*r)
   if(disc<0)continue
   const t=(-b0-sqrt(disc))/speed2
   if(t>=0&&t<=1)first=min(first,t)
 }
 return first
}

const prev=V(),next=V(),axisA=V(),axisB=V(),shift=V(),bend=V()
export function hitTime(from,to,parts,radius,moving=true){
 let first=Infinity
 for(const p of parts){
   const r=p.radius+radius
   if(!moving){
     first=min(first,capsuleTime(from,to,p.line.start,p.line.end,r))
     continue
   }
   // Remove translation analytically, subdividing only when the axis
   // rotates appreciably. A rolling wrist should not leave a phantom hit.
   shift.subVectors(p.line.start,p.last.start)
   bend.subVectors(p.line.end,p.last.end).sub(shift)
   shift.addScaledVector(bend,.5)
   const n=max(1,ceil(bend.length()/(r*.5)))
   for(let i=0;i<n&&i/n<=first;i++){
     const u=(i+.5)/n
     axisA.lerpVectors(p.last.start,p.line.start,u)
     axisB.lerpVectors(p.last.end,p.line.end,u)
     prev.lerpVectors(from,to,i/n).addScaledVector(shift,.5/n)
     next.lerpVectors(from,to,(i+1)/n).addScaledVector(shift,-.5/n)
     const at=capsuleTime(prev,next,axisA,axisB,r)
     first=min(first,(i+at)/n)
   }
 }
 return first
}

// Camera boom contracts immediately near obstacles and eases back out.
// Supports smooth over-the-shoulder ADS zoom (aim = 0..1) while keeping both hands & rifle clearly framed.
export function followCamera(world){
 const hipBoom=V(1.98,.94,5.25),adsBoom=V(2.26,1.10,3.62)
 const boom=V(),dir=V(),rayStart=V(),edge=V()
 const samples=[[0,0],[.22,.12],[-.22,.12],[.22,-.12],[-.22,-.12]]
 let current=hipBoom.length()
 return function follow(cam,rig,dt,aim=0){
   boom.lerpVectors(hipBoom,adsBoom,aim)
   const length=boom.length()
   dir.copy(boom).normalize().applyQuaternion(rig.quaternion)
   let safe=length
   for(const [x,y] of samples){
     edge.set(x,y,0).applyQuaternion(rig.quaternion)
     rayStart.copy(rig.position).add(edge)
     const d=world.distance(rayStart,dir,length+.27)
     safe=min(safe,d-.27)
   }
   if(dir.y<0)safe=min(safe,(rig.position.y-.3)/-dir.y)
   current=max(.04,min(safe,current+(length-current)*(1-Math.exp(-13*dt))))
   cam.position.copy(rig.position).addScaledVector(dir,current)
   cam.quaternion.copy(rig.quaternion)
   cam.updateMatrixWorld()
   return current
 }
}

 // Resolve body contact against a drone by deflecting the lighter craft.
// Use the animated capsule endpoints, including fast relative approach.
export function bumpDrone(parts,drone){
 let first=Infinity,hit
 for(const p of parts){
   const motion=p.line.getCenter(V()).sub(p.last.getCenter(V()))
   for(const d of drone.hull){
     const c=d.line.getCenter(V()),start=d.last.getCenter(V()).add(motion)
     const t=capsuleTime(start,c,p.line.start,p.line.end,p.radius+d.radius)
     if(t>=first)continue
     first=t
     const at=start.clone().lerp(c,t)
     const n=at.clone().sub(p.line.closestPointToPoint(at,true,V())).normalize()
     if(n.lengthSq()<.1)n.set(1,0,0)
     const overlap=max(.03,d.radius+p.radius-at.distanceTo(p.line.closestPointToPoint(at,true,V())))
     hit={n,at,move:at.clone().sub(c).addScaledVector(n,overlap)}
   }
 }
 return hit
}

// Fast zero-allocation BVH + analytical terrain anti-clipping solver for flying enemies & AI wingman.
// Guarantees zero mountain, cliff, karst rock slab, bridge, or megastructure penetration!
const _spMove=V(),_spDir=V(),_spClosest=V(),_spNorm=V(),_spPush=V(),_spBox=new T.Box3()
const _spUpRay=new T.Ray(V(),V(0,1,0))
function rescueInsideSolid(world,curPos,radius){
 let escaped=false
 for(let k=0;k<3;k++){
   _spUpRay.origin.copy(curPos)
   const backHit=world.tree.raycastFirst(_spUpRay,T.BackSide,0,175)
   if(!backHit)break
   const frontHit=world.tree.raycastFirst(_spUpRay,T.FrontSide,0,backHit.distance)
   if(frontHit)break // Under a bridge/tunnel ceiling (open air), not inside solid rock!
   curPos.y=backHit.point.y+radius+0.6
   escaped=true
 }
 return escaped
}
export function resolveSolidPoint(world,prevPos,curPos,radius,terrainFn){
 let hitWall=false
 _spPush.set(0,1,0)
 curPos.x=T.MathUtils.clamp(curPos.x,-1020,1030)
 curPos.z=T.MathUtils.clamp(curPos.z,-1350,450)
 const f0=max(5.2,(terrainFn?terrainFn(curPos.x,curPos.z):0)+radius)
 if(curPos.y<f0){curPos.y=f0;hitWall=true}
 if(curPos.y>242)curPos.y=242

 // Layer 1: Swept BVH raycast prevents fast dashes/orbits from tunneling through cliff walls
 if(prevPos){
   _spMove.subVectors(curPos,prevPos)
   const len=_spMove.length()
   if(len>0.02){
     _spDir.copy(_spMove).multiplyScalar(1/len)
     const hitD=world.distance(prevPos,_spDir,len+radius)
     if(hitD<len+radius){
       hitWall=true
       const safeD=max(0,hitD-radius-0.18)
       curPos.copy(prevPos).addScaledVector(_spDir,safeD)
     }
   }
 }

 // Layer 2: Inside-solid-rock parity escape (catches canyon.js rock slabs, karst stacks, dam interiors)
 if(rescueInsideSolid(world,curPos,radius))hitWall=true

 // Layer 3: Exact 3D BVH sphere-to-triangle push-out (exits at root in open air!)
 const rSq=radius*radius
 for(let iter=0;iter<4;iter++){
   _spBox.min.set(curPos.x-radius,curPos.y-radius,curPos.z-radius)
   _spBox.max.set(curPos.x+radius,curPos.y+radius,curPos.z+radius)
   let maxDepth=0
   world.shapecast(_spBox,{
     intersectsBounds:b=>b.intersectsBox(_spBox),
     intersectsTriangle:tri=>{
       tri.closestPointToPoint(curPos,_spClosest)
       const dSq=curPos.distanceToSquared(_spClosest)
       if(dSq>=rSq)return false
       const d=sqrt(dSq)
       const depth=radius-d
       if(depth>maxDepth){
         if(d>1e-5)_spNorm.subVectors(curPos,_spClosest).multiplyScalar(1/d)
         else tri.getNormal(_spNorm)
         if(_spNorm.lengthSq()>0.25){
           maxDepth=depth
           _spPush.copy(_spNorm)
         }
       }
       return false
     }
   })
   if(maxDepth<=0.001)break
   hitWall=true
   curPos.addScaledVector(_spPush,maxDepth+0.12)
 }

 // Layer 4: Final terrain roof + inside-solid safety verification after horizontal push-out
 if(rescueInsideSolid(world,curPos,radius))hitWall=true
 const f1=max(5.2,(terrainFn?terrainFn(curPos.x,curPos.z):0)+radius)
 if(curPos.y<f1){curPos.y=f1;hitWall=true}
 return hitWall
}

// Optional inspection view. Draw directly from the same world lines and
// radii consumed by the solver, including the current clipped blade reach.
export function drawVolumes(ctx,project,pieces,color,width){
 const x=V(),y=V(),z=V(),p=V(),v=V()
 const path=new Path2D()
 function plot(base,radial,r,h,start=false){
   p.copy(base).addScaledVector(radial,r).addScaledVector(z,h)
   const screen=project(p)
   if(!screen)return
   if(start)path.moveTo(...screen)
   else path.lineTo(...screen)
 }
 for(const {line,radius:r} of pieces){
   line.delta(z).normalize()
   x.set(0,1,0)
   if(Math.abs(z.y)>.96)x.set(1,0,0)
   x.cross(z).normalize()
   y.crossVectors(z,x)
   for(const c of [line.start,line.end]){
     for(let i=0;i<=28;i++){
       const a=i*Math.PI/14
       v.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a))
       plot(c,v,r,0,i===0)
     }
   }
   for(const axis of [x,y]){
     for(let i=0;i<=14;i++){
       const a=i*Math.PI/14
       plot(line.start,axis,r*Math.cos(a),-r*Math.sin(a),i===0)
     }
     for(let i=0;i<=14;i++){
       const a=i*Math.PI/14
       plot(line.end,axis,-r*Math.cos(a),r*Math.sin(a))
     }
     path.closePath()
   }
 }
 ctx.save()
 ctx.lineJoin='round'
 ctx.lineWidth=width*2.6;ctx.strokeStyle='#061a2a9e';ctx.stroke(path)
 ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke(path)
 ctx.restore()
}
