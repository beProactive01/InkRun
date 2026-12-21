import assert from 'node:assert/strict'
import test from 'node:test'
import { Group } from 'three'
import { bindWorld } from '../collision.js'
import { buildSquid } from '../fauna-squid.js'
import { batch } from '../sector-pass-kit.js'
import { startSquid, advanceSquid } from '../squid-combat.js'
import { makeInk } from '../squid-ink.js'
import { TRAILS } from '../wild-routes.js'
import { buildWreckMasts, wreckFrame } from '../wreck-masts.js'

const path=TRAILS.archive[1].path
const {point,back}=wreckFrame(path)
const owned=new Set(),own=r=>{owned.add(r);return r}
test.after(()=>{for(const resource of owned)resource.dispose()})

function wreck(wall=false){
  const b=batch()
  buildWreckMasts({path,b,fine:batch()})
  if(wall)b.block(...point(0,0,40).toArray(),24,30,1,0,0,Math.atan2(back.x,back.z))
  const mesh=b.mesh(null)
  const world=bindWorld(mesh,[null])
  mesh.geometry.dispose()
  own(world.tree.geometry)
  return world
}
const open=wreck(),cover=wreck(true)

function encounter(hz,pos=point(0,0,42),world=open){
  const scene=new Group(),sound=[],hits=[]
  const u=startSquid(path,(_kind,where,hp)=>{
    const animal=buildSquid(own)
    animal.o.position.fromArray(where)
    scene.add(animal.o)
    return {animal,o:animal.o,hp}
  })
  let tick=0
  const env={
    pos,world,roll:0,
    sfx:{squid:s=>sound.push(s),perfectDodge:()=>sound.push('dodge')},
    hurtPilot:amount=>hits.push({tick,amount}),
    art:{
      flash(){},
      inkCloud(from){
        const o=makeInk(own)
        o.position.copy(from)
        scene.add(o)
        return o
      },
    },
  }
  const step=()=>advanceSquid(u,1/hz,++tick/hz,env)
  function until(f){
    for(let i=0;i<hz*12;i++){
      if(f())return
      step()
    }
    assert.fail('Timed out awaiting '+f+' after '+sound.join(', '))
  }
  return {u,env,sound,hits,step,until,scene}
}

for(const hz of [20,30,60,120]){
  test(hz+' Hz: a cast locks its target and hits only once, a roll earns one counter',()=>{
    for(const action of ['stay','early','roll','leave']){
      const {u,env,hits,sound,step,until}=encounter(hz)
      until(()=>sound.includes('lash'))
      assert.deepEqual(sound,['windup','lash'])
      assert.equal(hits.length,0)
      if(action==='early' || action==='roll'){
        env.roll=.5
        if(action==='early')step()
        else until(()=>u.attack.hit)
        env.roll=0
      }
      if(action==='leave')env.pos.copy(point(16,0,42))
      until(()=>u.attack.ended)
      const tip=u.animal.tips[u.attack.side].clone().applyQuaternion(u.o.quaternion).add(u.o.position)
      assert.ok(tip.distanceTo(point(0,0,42))<.1)
      assert.equal(u.counter>0,action==='roll')
      env.pos.copy(point(0,0,42))
      until(()=>!u.attack)
      assert.equal(hits.length,Number(action==='stay'||action==='early'))
      assert.ok(hits.every(hit=>hit.amount>0))
      assert.equal(sound.filter(s=>s==='dodge').length,Number(action==='roll'))
    }
  })

  test(hz+' Hz: boosting away during windup outruns the arm',()=>{
    const {u,env,hits,until}=encounter(hz,point(0,0,52))
    until(()=>u.attack?.type==='lash')
    env.pos.copy(point(0,0,92))
    until(()=>u.attack?.ended)
    const tip=u.animal.tips[u.attack.side]
    assert.ok(Math.abs(tip.length()-60)<.1)
    assert.equal(hits.length,0)
    assert.equal(u.counter,0)
  })

  test(hz+' Hz: crossing the path of an extending tentacle takes one hit before the tip lands',()=>{
    const {u,env,hits,sound,until}=encounter(hz,point(0,0,52))
    until(()=>sound.includes('lash'))
    // At 20 Hz the club travels past this spot between two sampled poses.
    env.pos.copy(u.attack.last).lerp(u.attack.point,.42)
    until(()=>hits.length>0 || u.attack.ended)
    assert.equal(hits.length,1)
    assert.ok(!u.attack.ended)
    until(()=>!u.attack)
    assert.equal(hits.length,1)
  })

  test(hz+' Hz: both striped masts catch the reaching arm and leave a counter window',()=>{
    for(const side of [-1,1]){
      const {u,hits,sound,until}=encounter(hz,point(side*27,0,47))
      until(()=>sound.includes('snag'))
      assert.ok(u.hold>0 && u.counter>0)
      until(()=>u.pose.stun>.5)
      assert.ok(u.pose.reach>.9 && u.pose.wrap)
      until(()=>!u.attack)
      assert.equal(u.hold,0)
      assert.equal(u.counter,0)
      assert.equal(hits.length,0)
      assert.deepEqual(sound,['windup','lash','snag'])
    }
  })

  test(hz+' Hz: killing a tangled squid cancels the cast and the counter window',()=>{
    const {u,step,until,sound,hits}=encounter(hz,point(27,0,47))
    until(()=>u.pose.stun>.5)
    u.hp=0
    step()
    assert.ok(!u.attack && !u.hold && !u.counter && !u.pose.stun)
    until(()=>u.retired)
    assert.equal(u.o.parent,null)
    assert.equal(hits.length,0)
    assert.equal(sound.filter(s=>s==='snag').length,1)
  })

  test(hz+' Hz: thin cover shields a nearby pilot from both the club and the ink',()=>{
    const {u,env,sound,hits,until}=encounter(hz,point(0,0,42),cover)
    until(()=>sound.includes('lash'))
    assert.ok(u.attack.blocked && u.attack.point.distanceTo(env.pos)<3)
    env.roll=.5
    until(()=>u.attack.ended)
    env.roll=0
    assert.ok(!u.attack.hit && !sound.includes('dodge'))
    until(()=>!u.attack)
    assert.equal(u.counter,0)
    assert.ok(!sound.includes('snag'))
    until(()=>u.cloud)
    const {o}=u.cloud
    until(()=>o.position.distanceTo(env.pos)<o.scale.x*.7)
    assert.ok(o.position.clone().sub(point(0,0,40)).dot(back)<0)
    until(()=>!o.parent)
    assert.equal(hits.length,0)
  })

  test(hz+' Hz: ink travels from the mouth, pulses with a cooldown and fades',()=>{
    const {u,hits,env,until}=encounter(hz,point(0,0,78))
    until(()=>u.cloud)
    const {o}=u.cloud
    const mouth=u.animal.mouth.clone().applyQuaternion(u.o.quaternion).add(u.o.position)
    assert.ok(o.position.distanceTo(mouth)<.5)
    assert.equal(hits.length,0)
    until(()=>hits.length>=2)
    assert.ok(hits.every(hit=>hit.amount>0))
    assert.ok(hits[1].tick-hits[0].tick>hz*.35)
    env.pos.copy(point(0,0,180))
    until(()=>!u.cloud)
    assert.equal(o.parent,null)
    assert.equal(hits.length,2)
  })

  test(hz+' Hz: repeated ranged attacks and death leave no orphan clouds or late hits',()=>{
    const {u,hits,env,sound,scene,step,until}=encounter(hz,point(0,0,78))
    env.roll=1
    until(()=>sound.filter(s=>s==='ink').length>=2)
    assert.equal(hits.length,0)
    assert.equal(scene.children.length,2)
    env.roll=0
    u.hp=0
    step()
    assert.ok(!u.attack && !u.cloud && !u.counter)
    until(()=>u.retired)
    assert.equal(scene.children.length,0)
    assert.equal(u.o.visible,false)
    for(let i=0;i<hz;i++)step()
    assert.equal(hits.length,0)
  })
}
