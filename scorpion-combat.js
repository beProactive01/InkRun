import { Vector3, Quaternion } from 'three'
import { denFrame } from './quarry-den.js'
import { COUNTER_TIME } from './creature-combat.js'

const V=(...p)=>new Vector3(...p)
const {min,max,abs}=Math
const up=V(0,1,0)
export const STING_TIMES=[1.78,2,2.22]
export const CINDER_SPEED=98, STING_DURATION=2.6, CLAW_DURATION=1.92
const clamp=f=>max(0,min(1,f))
const snapAt=1.1+.45*.82
export function scorpionPose(type,seconds) {
  const sting=type==='sting', claw=type==='claw'
  return {
    windup:sting&&seconds<=1.5?clamp(seconds/1.5):0,
    strike:sting?clamp((seconds-1.5)/1.1):0,
    raise:claw&&seconds<=1.1?clamp(seconds/1.1):0,
    snap:claw?clamp((seconds-1.1)/.82):0,
  }
}

export function startScorpion(path,spawn) {
  const {point,back}=denFrame(path)
  const u=spawn('scorpion',point(-28,2.5,-14).toArray(),138,'火山蝎',true)
  const ground=(x,z)=>point(x,2.5,z)
  // The channel behind both pillars, open central floor and tunnel mouth.
  u.route=[ground(-5,-14),ground(6,1),ground(7,17),ground(-9,12),ground(3,-13),
    ground(28,-14),ground(4,-14),ground(-8,1),ground(-5,17),ground(6,-13),
    ground(-28,-14)]
  u.den=ground(0,-20)
  u.track=0;u.cd=1.35;u.pace=0;u.nextFoot=0
  u.o.rotation.y=Math.atan2(back.x,back.z)
  return u
}

const clear=(world,a,b)=>{
  const ray=b.clone().sub(a),d=ray.length()
  return d<.01||world.distance(a,ray.normalize(),d)>=d-.05
}
export function liveTip(u) {
  if(u.attack?.type!=='sting'||u.attack.age<.24||u.attack.age>=STING_TIMES[0]||!u.hp||u.freed)return
  return u.animal.tip.clone().applyQuaternion(u.o.quaternion).add(u.o.position)
}
export function interruptSting(u,at,env){
  if(!liveTip(u))return false
  u.attack=null
  u.stopped=4.2
  u.counter=COUNTER_TIME
  u.cd=1.12
  env.art.flash(at,0xffde63,1.15)
  env.sfx.scorpion('crack')
  return true
}

function face(u,delta,dt) {
  if(delta.x**2+delta.z**2<.01)return
  const q=new Quaternion().setFromAxisAngle(up,Math.atan2(delta.x,delta.z))
  u.o.quaternion.rotateTowards(q,dt*3.4)
}

// Slide around the low, broad shell before the regular terrain sweep.
// The pilot can still cross over the back or roll around either pincer.
export function avoidShell(u,pos,velocity,dt) {
  if(!u?.hp||u.freed||dt<=0)return
  const normal=pos.clone().sub(u.o.position)
  if(normal.lengthSq()>24*24)return
  normal.y*=1.66
  const d=normal.length()
  if(d<.001)return
  normal.y*=1.66
  const required=min(16,(10.6-d)*d/(dt*normal.length()))
  normal.normalize()
  velocity.addScaledVector(normal,max(0,required-velocity.dot(normal)))
}

function crawl(u,dt,env,p) {
  const at=u.o.position
  const goal=u.freed?u.den:u.route[u.track]
  const step=goal.clone().sub(at),d=step.length()
  const pilot=env.pos.clone().sub(at)
  const close=!u.freed && u.track!==0 && abs(pilot.y)<6.5 && pilot.length()<13
  const speed=close?0:min(13,Math.sqrt(52*d))
  u.pace+=max(-43*dt,min(36*dt,speed-u.pace))
  step.clampLength(0,u.pace*dt)
  at.add(step)
  if(u.freed)face(u,step,dt)
  else face(u,pilot,dt)
  const stride=step.clone().applyQuaternion(u.o.quaternion.clone().invert())
  const full=max(.0001,13*dt)
  p.speed=stride.length()/full
  p.strafe=stride.x/full;p.forward=stride.z/full
  u.nextFoot-=step.length()
  if(u.nextFoot<0){
    u.nextFoot+=3.1
    if(pilot.length()<72)env.sfx.scorpion('step')
  }
  if(!u.freed && goal.distanceToSquared(at)<.04)u.track=(u.track+1)%u.route.length
  if(u.freed||u.track===0||pilot.length()>132||!clear(env.world,at,env.pos))return
  if((u.cd-=dt)>0)return
  const ahead=V(0,0,1).applyQuaternion(u.o.quaternion).dot(pilot.clone().setY(0).normalize())
  if(ahead<.84 && Math.hypot(pilot.x,pilot.z)>1)return
  const claw=close&&ahead>.82&&abs(pilot.y)<5.1&&pilot.length()<12
  u.attack={type:claw?'claw':'sting',age:0,aim:env.pos.clone(),fired:0}
  u.pace=0
  env.sfx.scorpion(claw?'raise':'windup')
}

// Deal damage once as the pincers close. A committed attack has a fixed
// facing. Flying up, crossing behind it or rolling through it all work.
function pinch(u,env) {
  const offset=env.pos.clone().sub(u.o.position).applyQuaternion(u.o.quaternion.clone().invert())
  if(!clear(env.world,u.o.position,env.pos))return
  const contact=offset.z>=0 && offset.z<12 && abs(offset.x)<6 && abs(offset.y)<5
  if(contact && !env.roll)env.hurtPilot(128)
  else if(u.attack.evaded || (contact && env.roll>0)){
    u.counter=COUNTER_TIME
    env.sfx.perfectDodge()
  }
}

export function advanceScorpion(u,dt,t,env) {
  const at=u.o.position
  const p=u.pose??={hurt:0,death:0,stun:0}
  p.hurt=max(0,p.hurt-dt*4)
  p.speed=p.forward=p.strafe=0
  u.counter=max(0,(u.counter||0)-dt)
  if(!u.hp||u.freed){
    u.attack=null
    u.counter=u.stopped=0
  }
  if(!u.hp){
    if(u.retired)return
    p.death=min(1,p.death+dt)
  }else if(u.stopped>0){
    u.stopped=max(0,u.stopped-dt)
  }else if(!u.attack)crawl(u,dt,env,p)
  const a=u.attack
  if(a){
    a.age+=dt
    const limit=a.type==='claw'?.57:.94
    if(a.age<limit){
      a.aim.copy(env.pos)
      face(u,a.aim.clone().sub(at),dt)
    }else if(a.type==='claw' && env.roll>0 && env.pos.distanceTo(a.aim)<12)a.evaded=true
  }
  Object.assign(p,scorpionPose(a?.type,a?.age))
  p.stun=clamp(p.stun+(u.stopped>0?4:-3)*dt)
  p.counter=min(1,u.counter*4)
  u.animal.animate(t,dt,p)
  u.harness?.update(p,u.stopped>0,u.freed)
  if(!u.hp){
    if(p.death>=1){
      u.o.removeFromParent();u.o.visible=false;u.retired=true
    }
    return
  }
  if(!a)return
  if(a.type==='claw'){
    if(!a.fired && a.age>=snapAt){
      a.fired=1
      env.sfx.scorpion('claw')
      pinch(u,env)
    }
  }else{
    while(a.fired<STING_TIMES.length && a.age>=STING_TIMES[a.fired]){
      const tip=u.animal.tip.clone().applyQuaternion(u.o.quaternion).add(at)
      const dir=a.aim.clone().sub(tip).normalize().applyAxisAngle(up,[0,-.1,.1][a.fired++])
      if(dir.lengthSq()>.99&&clear(env.world,at,tip)){
        env.sfx.scorpion('shoot')
        env.emitCinder(tip,dir,CINDER_SPEED,84)
      }
    }
  }
  if(a.age>=(a.type==='claw'?CLAW_DURATION:STING_DURATION)){
    u.attack=null
    u.cd=a.type==='claw'?.85:1.6
  }
}
