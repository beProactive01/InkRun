// The lock and the box hang vertically even as the airframe banks.
import { creatureInSight } from './operation-weapons.js'

const clamp=x=>Math.min(1,Math.max(0,x))
export const COVER_RADIUS=10

export function sightLock(u,world,cam,origin,front,assist){
  if(!u.hp||u.released)return null
  const lock=u.o.position.clone()
  lock.y-=6
  const delta=lock.clone().sub(cam)
  const along=delta.dot(front)
  if(along<=0||along>172)return null
  const radius=1.35+(assist ? .013*along : 0)
  if(delta.addScaledVector(front,-along).lengthSq()>radius*radius)return null
  // Looking straight down, the fuselage blocks the lock. Looking straight
  // up, the box does. Test the camera and the firing side independently.
  for(const from of [origin,cam]){
    const dy=from.y-lock.y
    if(dy< -3||dy>6){
      const slopeSq=((from.x-lock.x)**2+(from.z-lock.z)**2)/(dy*dy)
      if(slopeSq<(dy>0 ? .16 : .25))return null
    }
  }
  return creatureInSight(world,cam,origin,front,lock)?lock:null
}

export function cutTow(u,where,art,sfx){
  if(!u.hp||u.released)return
  u.released=true
  u.hp=u.warn=0
  u.objective=false
  u.tug.animate(0,0,{depart:.001,warn:0,hurt:0})
  art.flash(where,0xffce56,1.05)
  sfx.tug('lock')
}

// A pilot can still shoot down a tug. The box separates before it rolls.
// With a severed lock the tow pilot instead turns towards the open passage.
export function leaveShaft(u,t,dt,art) {
  if(!u.o.visible)return
  if(!u.exit){
    u.exit={origin:u.o.position.clone(),age:0,yaw:u.o.rotation.y}
    u.warn=0
  }
  const {origin,yaw}=u.exit
  u.exit.age+=dt
  const f=clamp(u.exit.age/(u.released?3.1:.74))
  u.tug.animate(t,dt,{warn:0,depart:Math.max(.001,f),hurt:u.released?0:1})
  const at=u.o.position
  at.copy(origin)
  if(u.released){
    const turn=Math.atan2(Math.sin(Math.PI-yaw),Math.cos(Math.PI-yaw))
    const v=clamp(f*3)
    u.o.rotation.y=yaw+turn*v*v*(3-2*v)
    at.y+=f*(2-f)*40
    at.z-=f*f*112
  }else{
    at.y-=4.5*f*f
    u.o.rotation.z=f*f*2.1
    u.o.rotation.x=-.56*f
  }
  if(f>=1){
    if(!u.released)art.flash(at,0xff8636,3)
    u.o.visible=false
  }
}

export function lowerBox(u,t,dt){
  u.fall=(u.fall||0)+dt
  const f=clamp(u.fall/.8)
  // The brake arrests the fall before the case starts to hover.
  u.o.position.copy(u.home)
  u.o.position.y+=.28*Math.sin(t*2.7)*f-3*f*f*(3-2*f)
  u.o.rotation.y=u.heading+.08*Math.sin(t*1.3)
  u.o.rotation.z=.14*Math.sin(f*Math.PI*2)*(1-f)
  u.cover.visible=!!u.secured
  if(u.secured)u.cover.scale.setScalar(COVER_RADIUS*clamp(f*3))
}

// First contact on a swept segment, including a shot born inside the field.
// Only enemy fire is stopped. The pilot and both firing sights stay clear.
export function coverDistance(boxes,from,dir,limit){
  let best=Infinity
  for(const u of boxes){
    if(!u.hp||!u.secured||!u.cover.visible)continue
    const delta=u.o.position.clone().sub(from)
    const along=delta.dot(dir)
    const r=u.cover.scale.x
    const depthSq=r*r-delta.lengthSq()+along*along
    if(depthSq<0)continue
    const half=Math.sqrt(depthSq)
    if(along+half<0)continue
    const d=Math.max(0,along-half)
    if(d<=limit && d<best)best=d
  }
  return best
}
