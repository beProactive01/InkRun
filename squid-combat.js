import { Vector3, Quaternion, Line3 } from 'three'
import { COUNTER_TIME } from './creature-combat.js'
import { wreckFrame, mastAxis } from './wreck-masts.js'

const V=(...a)=>new Vector3(...a)
const front=V(0,0,1)
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
export const LASH_WINDUP=1.12, LASH_DURATION=2.23, INK_WINDUP=1.2, INK_DURATION=1.8
const CONTACT=LASH_WINDUP+.34, RELEASE=CONTACT+.12, SNAG=2.65, ARM_RANGE=60

// Same clip in the guide and on the wreck. The reaching club starts from
// a fully coiled arm and the relaxed arm takes over during the return.
export function squidPose(type,age){
  if(type==='lash'){
    const reach=age<RELEASE?smooth((age-LASH_WINDUP)/.34):1-smooth((age-RELEASE)/.65)
    return {windup:age<CONTACT?smooth(age/LASH_WINDUP)*(1-reach):0,reach,ink:0}
  }
  const ink=type==='ink'?(age<INK_WINDUP?smooth(age/INK_WINDUP):1-smooth((age-INK_WINDUP)/.6)):0
  return {windup:0,reach:0,ink}
}

export function startSquid(path,spawn){
  const wreck=wreckFrame(path)
  const u=spawn('squid',wreck.point(0,-11,-3).toArray(),152,'巨型乌贼',true)
  u.wreck=wreck
  u.o.quaternion.setFromUnitVectors(front,wreck.back)
  u.pose={hurt:0,death:0,stun:0}
  u.age=0;u.cd=1.34;u.side=0;u.counter=0
  return u
}

function worldPoint(u,local){
  return local.clone().applyQuaternion(u.o.quaternion).add(u.o.position)
}

// Lock the club trajectory after the last part of the telegraph. Clip at
// the first real surface. Only the wreck's two striped posts can snag it.
function commit(u,a,env){
  // Boosting out of reach during the windup must not stretch the arm
  // through the whole ship or beyond the animated mesh's bounds.
  a.point.sub(u.o.position).clampLength(0,ARM_RANGE).add(u.o.position)
  const origin=worldPoint(u,u.animal.tips[a.side])
  const delta=a.point.clone().sub(origin)
  const range=delta.length()
  delta.normalize()
  const distance=env.world.distance(origin,delta,range)
  a.blocked=distance<range-.03
  if(a.blocked){
    a.point.copy(origin).addScaledVector(delta,distance)
    a.snag=mastAxis(u.wreck,a.point)
  }
  a.aim=a.point.clone().sub(u.o.position).applyQuaternion(u.o.quaternion.clone().invert())
  a.last=origin
  env.sfx.squid('lash')
}

function launchInk(u,a,env){
  const from=worldPoint(u,u.animal.mouth||V(0,0,4))
  const dir=a.point.clone().sub(from)
  const travel=Math.max(0,Math.min(94,dir.length()))
  dir.normalize()
  const gap=env.world.distance(u.o.position,from.clone().sub(u.o.position).normalize(),from.distanceTo(u.o.position))
  if(gap<from.distanceTo(u.o.position)-.05)return
  const distance=env.world.distance(from,dir,travel)
  u.cloud?.o.removeFromParent()
  const o=env.art.inkCloud(from,dir)
  u.cloud={o,from,dir,distance:Math.max(0,distance-.6),age:0,cd:0}
  env.sfx.squid('ink')
}
function driftInk(u,dt,env){
  const c=u.cloud
  if(!c)return
  const {o,dir,from,distance}=c
  c.age+=dt
  const end=distance/40+2.55
  const f=clamp(c.age/end)
  o.material.uniforms.age.value=f
  o.position.copy(from).addScaledVector(dir,Math.min(distance,c.age*40))
  o.scale.setScalar((1+9*smooth(c.age/1.05))*(1+.1*f))
  o.rotateZ(-.27*dt)
  c.cd-=dt
  if(!u.hp || f>=1){
    o.removeFromParent();u.cloud=null
    return
  }
  if(c.cd>0||env.roll||f>.87)return
  const ray=env.pos.clone().sub(o.position)
  const d=ray.length()
  if(d<o.scale.x*.87 && env.world.distance(o.position,ray.normalize(),d)>=d-.05){
    env.hurtPilot(46)
    c.cd=.7
  }
}

function strike(u,a,env){
  const tip=worldPoint(u,u.animal.tips[a.side])
  const nearest=new Line3(a.last,tip).closestPointToPoint(env.pos,true,V())
  const delta=env.pos.clone().sub(nearest)
  const dist=delta.length()
  if(!a.hit && dist<3.45 && env.world.distance(nearest,delta.normalize(),dist)>=dist-.03){
    a.hit=true
    if(env.roll)a.dodged=true
    else {a.damaged=true;env.hurtPilot(155)}
  }
  a.last=tip
  if(a.age<CONTACT)return
  a.ended=true
  if(a.snag){
    const inverse=u.o.quaternion.clone().invert()
    u.pose.wrap=a.snag.clone().sub(a.point).applyQuaternion(inverse)
    u.pose.wrapAxis=V(0,1,0).applyQuaternion(inverse)
    u.snarled=true
    u.hold=SNAG
    u.counter=SNAG
    env.art.flash(a.point,0xffcd62,1.8)
    env.sfx.squid('snag')
  }else if(a.dodged&&!a.damaged&&(!a.blocked||a.hit)){
    u.counter=COUNTER_TIME
    env.sfx.perfectDodge()
  }
}

export function advanceSquid(u,dt,t,env){
  if(u.retired)return
  const p=u.pose,at=u.o.position
  p.hurt=Math.max(0,p.hurt-dt*4)
  u.age+=dt
  u.counter=Math.max(0,u.counter-dt)
  driftInk(u,dt,env)
  if(!u.hp){
    u.hold=0;u.counter=0;u.attack=null
    p.death=clamp(p.death+dt/1.42)
    p.stun=p.windup=p.ink=p.counter=0
    p.reach=Math.max(0,(p.reach||0)-dt*2.5)
    at.y-=dt*(1+6*p.death)
    u.animal.animate(t,dt,p)
    if(p.death>=1){u.o.removeFromParent();u.o.visible=false;u.retired=true}
    return
  }
  if(!u.attack){
    const s=u.age
    const drift=u.wreck.point(4*Math.sin(.64*s),2.4*Math.sin(s*1.32)-11*(1-smooth(s/1.7)),-3+3*Math.sin(.8*s))
    at.add(drift.sub(at).clampLength(0,dt*10))
    const d=at.distanceTo(env.pos)
    if(d<127 && (u.cd-=dt)<=0){
      const type=u.nextInk||d>ARM_RANGE?'ink':'lash'
      u.nextInk=type==='lash'
      u.attack={type,side:u.side,point:env.pos.clone(),age:0}
      if(type==='lash'){u.side=1-u.side;env.sfx.squid('windup')}
    }
  }
  const a=u.attack
  if(!a||a.age<.82){
    const to=env.pos.clone().sub(at)
    if(to.lengthSq()>.01)u.o.quaternion.rotateTowards(new Quaternion().setFromUnitVectors(front,to.normalize()),dt*3.1)
    if(a)a.point.copy(env.pos)
  }
  if(a){
    if(u.hold>0)u.hold=Math.max(0,u.hold-dt)
    else a.age+=dt
    if(a.type==='lash'){
      if(a.age>=.82 && a.age<CONTACT && env.roll && a.point.distanceTo(env.pos)<10)a.dodged=true
      if(a.age>=LASH_WINDUP&&!a.aim)commit(u,a,env)
    }else if(!a.fired && a.age>=INK_WINDUP){a.fired=true;launchInk(u,a,env)}
  }
  Object.assign(p,squidPose(a?.type,a?.age),{aim:a?.aim,side:a?.side??0})
  p.stun=clamp(p.stun+(u.hold>0?4:-4)*dt)
  if(!p.stun)p.wrap=null
  p.counter=clamp(u.counter*4)
  u.animal.animate(t,dt,p)
  if(!a)return
  if(a.type==='lash'&&a.aim&&!a.ended)strike(u,a,env)
  if(a.age>=(a.type==='lash'?LASH_DURATION:INK_DURATION)){
    u.attack=null;u.cd=a.type==='lash'?.82:1.4
  }
}
