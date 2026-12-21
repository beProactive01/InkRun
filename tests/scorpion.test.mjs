import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3,Group } from 'three'
import { bindWorld } from '../collision.js'
import { buildScorpion } from '../fauna-scorpion.js'
import { startScorpion, advanceScorpion, interruptSting, liveTip, avoidShell } from '../scorpion-combat.js'
import { TRAILS } from '../wild-routes.js'
import { denFrame, carveDen } from '../quarry-den.js'
import { batch } from '../sector-pass-kit.js'

const V=(...p)=>new Vector3(...p)
const path=TRAILS.forge[1].path
const {point}=denFrame(path)
const owned=new Set(), own=r=>{owned.add(r);return r}
const noop=()=>{}
function actor(hz=60){
  const u=startScorpion(path,(_kind,where,hp)=>{
    const animal=buildScorpion(own)
    animal.o.position.fromArray(where)
    return {animal,o:animal.o,hp}
  })
  const sound=[],hits=[],shots=[]
  const env={
    pos:point(0,8,36),roll:0,world:{distance:(a,b,r)=>r},
    sfx:{scorpion:s=>sound.push(s),perfectDodge:()=>sound.push('dodge')},
    emitCinder:(p,d,speed)=>shots.push({p,d,speed}),art:{flash:noop},
    hurtPilot:amount=>hits.push(amount),
  }
  let tick=0
  const step=()=>advanceScorpion(u,1/hz,++tick/hz,env)
  function until(f){
    for(let n=0;n<hz*15;n++){
      if(f())return
      step()
    }
    assert.fail('actor did not reach expected phase')
  }
  return {u,env,sound,hits,shots,step,until}
}
test('the scorpion starts concealed and its whole patrol stays on the cut stone floor',()=>{
  const b=batch(),fine=batch()
  carveDen({b,fine,path})
  const floor=new Group()
  floor.add(b.mesh(null),fine.mesh(null))
  const world=bindWorld(floor,[null])
  // Sleepers and rails sit slightly above the level walking surface.
  const stone=bindWorld(floor.children[0],[null])
  const {u,env,until}=actor()
  env.world=world
  env.pos=V(...path[4]).lerp(V(...path[3]),.47)
  const visible=()=>{
    const d=u.o.position.clone().sub(env.pos)
    return world.distance(env.pos,d.clone().normalize(),d.length())>=d.length()-.01
  }
  assert.equal(visible(),false)
  until(()=>!!u.attack)
  assert.equal(visible(),true)
  for(const [i,p] of u.route.entries()){
    const next=u.route[(i+1)%u.route.length]
    for(let j=0;j<=30;j++){
      const a=p.clone().lerp(next,j/30)
      assert.ok(Math.abs(stone.distance(a,V(0,-1,0),8)-2.5)<.001)
      assert.ok(world.distance(a,V(0,-1,0),8)>=2.27)
      for(let n=0;n<36;n++){
        const t=n*Math.PI/18
        assert.ok(world.distance(a,V(Math.cos(t),0,Math.sin(t)),12)>=10.2,'patrol cuts through rock')
      }
    }
  }
  floor.children.forEach(m=>m.geometry.dispose())
  stone.tree.geometry.dispose()
  world.tree.geometry.dispose()
})

for(const hz of [20,30,60,120]){
  test(hz+' Hz: three cinders come from the moving tip, interrupting it cancels all three',()=>{
    const {u,step,shots,until}=actor(hz)
    until(()=>!!u.attack)
    assert.equal(u.attack.type,'sting')
    while(u.attack){
      const before=shots.length
      step()
      if(shots.length>before){
        const tip=u.animal.tip.clone().applyQuaternion(u.o.quaternion).add(u.o.position)
        const {p,d,speed}=shots.at(-1)
        assert.ok(p.distanceTo(tip)<.001)
        assert.ok(Math.abs(d.length()-1)<.001 && speed>0)
      }
    }
    assert.equal(shots.length,3)
    assert.ok(!liveTip(u))
    const retry=actor(hz)
    retry.until(()=>!!liveTip(retry.u))
    const end=liveTip(retry.u)
    assert.ok(interruptSting(retry.u,end,retry.env))
    assert.ok(!interruptSting(retry.u,end,retry.env))
    retry.until(()=>!retry.u.stopped)
    assert.equal(retry.shots.length,0)
    assert.equal(retry.u.counter,0)
    retry.until(()=>!!retry.u.attack)
    retry.u.freed=true
    for(let n=0;n<hz*6;n++)retry.step()
    assert.equal(retry.shots.length,0)
    assert.ok(retry.u.o.position.distanceTo(retry.u.den)<.01)
  })
  test(hz+' Hz: claws hit once, a roll opens a counter and cover cancels the hit',()=>{
    for(const mode of ['hit','roll','cover','rise']){
      const a=actor(hz)
      const {u,env,sound,hits,step,until}=a
      u.track=2
      u.o.position.copy(u.route[1])
      u.o.quaternion.identity()
      env.pos.copy(u.o.position).add(V(0,0,10.8))
      until(()=>u.attack?.age>.95)
      assert.equal(u.attack.type,'claw')
      assert.deepEqual(hits,[])
      if(mode==='cover')env.world.distance=()=>2
      if(mode==='rise')env.pos.y+=10
      if(mode==='roll')env.roll=.5
      until(()=>!u.attack)
      assert.equal(hits.length,Number(mode==='hit'))
      assert.equal(sound.filter(s=>s==='dodge').length,Number(mode==='roll'))
      assert.equal(u.counter>0,mode==='roll')
      u.hp=0
      for(let i=0;i<hz+1;i++)step()
      assert.equal(u.o.visible,false)
      assert.equal(u.counter,0)
    }
  })
}
test('a low approach slides past the claws and leaves the overhead route open',()=>{
  const {u}=actor()
  const velocity=V(10,0,-55)
  const near=u.o.position.clone().add(V(0,0,11))
  avoidShell(u,near,velocity,.05)
  assert.equal(velocity.x,10)
  assert.ok(near.addScaledVector(velocity,.05).distanceTo(u.o.position)>=10.6)
  const above=u.o.position.clone().add(V(0,12,0))
  velocity.set(10,0,-55)
  avoidShell(u,above,velocity,.05)
  assert.deepEqual(velocity.toArray(),[10,0,-55])
})
test.after(()=>{for(const resource of owned)resource.dispose()})
