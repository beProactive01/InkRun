import { Vector3, Quaternion, Matrix4, Line3 } from 'three'
import { buildCreature as aquatic } from './fauna-archive.js'
import { buildCreature as volcanic } from './fauna-forge.js'
import { buildCreature as alpine } from './fauna-pass.js'

const V = (...args)=>new Vector3(...args)
const {sin,cos,min,max,PI}=Math
const up=V(0,1,0)
const smooth=f=>f*f*(3-2*f)
const names={archive:['电鳐','巨型灯笼鱼'],forge:['火蝠','火龙'],pass:['雪鹰','巨型雪鸮']}
export const species=(id,big)=>names[id][+big]

// Meshes, rig and shader uniforms are reused after the last fall animation.
// No two live animals share a skeleton, even within a flock.
export function creaturePool(id,own){
  const build={archive:aquatic,forge:volcanic,pass:alpine}[id]
  const pools=[[],[]]
  return {
    borrow(big,messenger=false){
      const list=pools[+big]
      let model=list.find(m=>!m.busy && m.messenger===messenger)
      if(!model){model=build(big,own,messenger);model.messenger=messenger;list.push(model)}
      model.busy=true
      model.o.visible=true;model.o.scale.setScalar(1);model.o.rotation.set(0,0,0)
      return {o:model.o,animal:model,large:big}
    },
    reset(){for(const list of pools)for(const m of list)m.busy=false},
  }
}

const matrix=new Matrix4(),facing=new Quaternion(),segment=new Line3(),hit=V()
const forward=V(0,0,1)
const bank=new Quaternion()
function orient(o,at,dt,tilt=0) {
  if(at.distanceToSquared(o.position)<.01)return
  matrix.lookAt(at,o.position,up)
  facing.setFromRotationMatrix(matrix)
  if(tilt)facing.multiply(bank.setFromAxisAngle(forward,tilt))
  o.quaternion.rotateTowards(facing,Math.min(4.65*dt,o.quaternion.angleTo(facing)*(1-Math.exp(-12*dt))))
}

// An animal that misses banks away, then approaches its patrol from the side.
// Shrink the turn against solid terrain so its arc fits on the near side.
function peelOff(u,axis,id,world) {
  const start=u.o.position.clone()
  const sign=u.base%2?1:-1, eagle=id==='pass'
  const lateral=V().crossVectors(up,axis)
  if(lateral.lengthSq()<.001)lateral.set(1,0,0)
  lateral.normalize().multiplyScalar(sign)
  const lift=V().crossVectors(axis,lateral).multiplyScalar(sign)
  lateral.addScaledVector(lift,eagle?1.15:id==='forge'?-.38:.12).normalize()
  const radius=u.large?7.9:eagle?6.9:5.7
  const clearance=world.tree?.closestPointToPoint(start)?.distance??Infinity
  const space=max(0,(clearance-(u.radius??(u.large?5.8:3.22))*.85)/2)
  u.turn={start,axis,lateral,sign,radius:min(radius,space),
    time:0, duration:u.large?1.04:eagle?.94:.88}
}
function bankAround(u,dt){
  const b=u.turn
  b.time+=dt
  const f=min(1,b.time/b.duration)
  const theta=PI*f*f*(2-f)
  const s=sin(theta),c=cos(theta)
  const at=u.o.position
  const old=at.clone()
  at.copy(b.start).addScaledVector(b.axis,b.radius*s).addScaledVector(b.lateral,b.radius*(1-c))
  const course=at.clone().addScaledVector(b.axis,c).addScaledVector(b.lateral,s)
  const lean=b.sign*sin(PI*f)
  orient(u.o,course,dt,-lean*(u.large?.42:.96))
  u.pose.bank=lean
  u.pose.speed=min(1,old.distanceTo(at)/max(.001,dt*37))
  if(f===1)u.turn=null
}

export const COUNTER_TIME=1.65
export function counterDamage(u,damage){
  return u.counter>0 && !u.immune && !!u.hp ? damage*1.3 : damage
}
function clear(world,a,b){
  const dir=b.clone().sub(a),d=dir.length()
  return d<.1||world.distance(a,dir.normalize(),d)>=d-.08
}

// Distinct tells are animated by the rig. Only the first part of a wind-up
// tracks the pilot. The final direction is readable and can be dodged.
export function animateCreature(u,dt,t,env){
  const {id,pos,art,world,hurtPilot,sfx,emit}=env
  const sea=id==='archive',fire=id==='forge',big=u.large
  const at=u.o.position, phase=t+u.base*1.9
  const pose=u.pose??={windup:0,strike:0,hurt:0,death:0,speed:.35}
  pose.hurt=max(0,pose.hurt-dt*3.7)
  pose.bank=0
  if(!u.hp||u.freed||u.immune){
    u.attack=u.turn=null
    u.counter=0
    pose.windup=pose.strike=0
  }
  if(!u.hp){
    pose.counter=0
    if(!u.animal.busy||!u.o.visible||u.retired)return
    pose.death=min(1,pose.death+dt)
    pose.windup=pose.strike=0
    at.y-=dt*(sea?4.5:17)*pose.death
    u.animal.animate(t,dt,pose)
    if(pose.death>=1){
      u.retired=true;u.o.visible=false;u.o.removeFromParent();u.animal.busy=false
    }
    return
  }
  if(u.freed){
    u.flight=(u.flight??0)+dt
  }
  const size=u.o.scale.x,rate=u.elite?.79:1
  const dive=!big&&!sea||big&&sea
  const wind=(big?1.76:sea?1.32:1.14)*rate
  const length=big?fire?1.65:sea?.84:.97:sea?.52:.73
  const distance=pos.distanceTo(at)
  u.counter=max(0,(u.counter||0)-dt)
  if(!u.attack && u.turn){
    u.cd-=dt
    bankAround(u,dt)
  }else if(!u.attack){
    pose.windup=pose.strike=0
    const f=phase*(big?.68:fire?1.04:.91)
    const side=big?11:15
    const goal=u.home.clone().add(V(side*sin(f),cos(f*1.38)*(big?5:8),side*cos(f)))
    if(u.freed)goal.copy(u.home).add(V(18*sin(f),18+u.flight*22,18*cos(f)))
    const old=at.clone()
    const gap=goal.distanceTo(at)
    const returning=gap>23
    const speed=u.freed?48:big?36:fire?43:46
    const destination=returning&&!clear(world,at,goal)?u.home:goal
    const move=destination.clone().sub(at).multiplyScalar(1-Math.exp(-dt*2.7)).clampLength(0,speed*dt)
    if(!returning||clear(world,at,at.clone().add(move)))at.add(move)
    pose.speed=min(1,old.distanceTo(at)/max(.001,dt*41))
    orient(u.o,u.freed||returning?destination:pos,dt)
    if(!u.freed && !u.immune && distance<127 && (u.cd-=dt)<=0 && clear(world,at,pos)){
      u.attack={age:0,aim:pos.clone(),from:at.clone(),fired:0,hit:false}
      sfx.creature(id,big,'call')
    }
  } else {
    const a=u.attack
    a.age+=dt
    pose.windup=a.age<wind?a.age/wind:0
    pose.strike=max(0,min(1,(a.age-wind)/length))
    if(a.age<wind*.65)a.aim.copy(pos)
    // Remember a roll only once the attack has committed to this pilot.
    if(dive && env.roll>0 && a.age>=wind*.65 && !a.hit && !a.finished &&
      pos.distanceToSquared(a.aim)<17**2)a.evaded=true
    const axis=a.aim.clone().sub(a.from).normalize()
    const mouth=at.clone().addScaledVector(axis,(big?5.8:2.1)*size)
    if(u.animal.mouth)mouth.copy(u.animal.mouth).multiplyScalar(size).applyQuaternion(u.o.quaternion).add(at)
    if(a.age<wind){
      pose.speed=.12
      orient(u.o,a.aim,dt)
      if(dive){
        const rise=(!big&&!fire?10:2)*sin(PI*pose.windup)
        at.copy(a.from).addScaledVector(axis,-3*sin(PI*pose.windup))
        at.y+=rise
      }
      if(!big&&sea || big&&!sea){
        const color=fire?0xffb534:sea?0x55fffb:0xbbebff
        // Sparks gather at the mouth before a ranged attack.
        const r=3.5*(1-pose.windup)+.7
        const p=mouth.clone().add(V(r*sin(t*14),r*cos(t*14),.6*cos(t*9)))
        art.line(p,mouth,color,.08+.15*pose.windup,.081)
      }
      if(big&&sea && distance<69 && distance>9 && clear(world,at,pos))
        env.vel.addScaledVector(axis,-dt*65*pose.windup)
    }else{
      const f=pose.strike
      pose.speed=.97
      if(!a.released){sfx.creature(id,big,'strike');a.released=true}
      if(dive){
        if(!a.finished){
          const span=a.from.distanceTo(a.aim)
          const reach=min(91,span+7)
          const limit=world.distance(a.from,axis,reach+6)-6
          const fly=min(reach,max(0,limit))*smooth(min(1,f*1.46))
          segment.start.copy(at)
          at.copy(a.from).addScaledVector(axis,fly)
          segment.end.copy(at)
          segment.closestPointToPoint(pos,true,hit)
          if(!a.hit && hit.distanceTo(pos)<(big?7.8:5.2)*size && clear(world,hit,pos)){
            if(env.roll>0)a.evaded=true
            else {a.hit=true;hurtPilot(big?161:fire?88:97)}
          }
          if(f*1.46>=1){
            a.finished=true
            if(a.evaded&&!a.hit && fly>=span && clear(world,at,pos)){
              u.counter=COUNTER_TIME
              sfx.perfectDodge?.()
            }
            if(axis.lengthSq()>.99)peelOff(u,axis,id,world)
          }
        }else if(u.turn)bankAround(u,dt)
      }else if(big&&fire){
        const d=axis.clone().applyAxisAngle(up,(f-.5)*.48)
        const clearMouth=clear(world,at,mouth)
        const range=world.distance(mouth,d,108)
        const tip=mouth.clone().addScaledVector(d,range)
        orient(u.o,tip,dt)
        const burning=mouth.clone().lerp(tip,min(1,f*6))
        segment.start.copy(mouth);segment.end.copy(burning)
        segment.closestPointToPoint(pos,true,hit)
        if(f>.09 && f<.93 && hit.distanceTo(pos)<5.3 && a.fired<=a.age &&
          clearMouth && clear(world,mouth,pos)){
          a.fired=a.age+.36;hurtPilot(69)
        }
        if(clearMouth)art.breath(mouth,burning,t,f)
      }else if(big){
        // The second fan is offset so a sidestep beats both volleys.
        if(a.fired<2&&f>=.09+a.fired*.51){
          for(let i=-2;i<=2;i++){
            const d=axis.clone().applyAxisAngle(up,(i+(a.fired?.5:0))*.112)
            emit(mouth,d,83,68)
          }
          a.fired++
        }
      }else if(!a.fired && f>.24){
        a.fired++
        if(clear(world,at,a.aim)){
          const mid=at.clone().lerp(a.aim,.49).add(V(2.2,-1.6,0))
          art.line(at,mid,0x71ffff,.22,.27)
          art.line(mid,a.aim,0x71ffff,.22,.27)
          art.flash(a.aim,0x9adfff,1.5,true)
          if(pos.distanceTo(a.aim)<7.5 && clear(world,a.aim,pos))hurtPilot(81)
        }
      }
      if(f===1){
        u.attack=null;u.cd=(big?2.69:3.37)*rate
        pose.windup=pose.strike=0
      }
    }
  }
  pose.counter=min(1,u.counter*4)
  u.animal.animate(t,dt,pose)
}
