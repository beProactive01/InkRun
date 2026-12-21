import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Line3, Vector3 } from 'three'
import { TRAILS } from '../wild-routes.js'
import { fieldMission } from '../wild-mission.js'
import { animateCreature, creaturePool, species, counterDamage, COUNTER_TIME } from '../creature-combat.js'

const V = (...args) => new Vector3(...args)
const chapters = ['archive', 'forge', 'pass']

function collection(id) {
  const resources = new Set()
  const pool = creaturePool(id, resource => {
    resources.add(resource)
    return resource
  })
  return { resources, pool }
}

// The birds use rigid joint transforms, the other creatures also move their
// fins, wings and jaws in the vertex shader. Sample both kinds of animation.
function snapshot(o) {
  o.updateMatrixWorld(true)
  const values = [], materials = new Set()
  o.traverse(part => {
    if (!part.isMesh) return
    values.push(...part.matrixWorld.elements)
    materials.add(part.material)
  })
  for (const material of materials) {
    for (const { value } of Object.values(material.uniforms)) {
      for (const data of [value].flat()) {
        if (typeof data === 'number') values.push(data)
        else if (data.toArray) values.push(...data.toArray())
      }
    }
  }
  assert.ok(values.length && values.every(Number.isFinite), 'invalid joint or shader data')
  return values
}

function verifyModel({ o, animal }, resources) {
  let meshes = 0
  o.traverse(part => {
    if (!part.isMesh) return
    meshes++
    const { geometry, material } = part
    assert.ok(resources.has(geometry) && resources.has(material), 'unmanaged GPU resource')
    const vertexCount = geometry.attributes.position.count
    assert.ok(vertexCount > 0)
    for (const attr of Object.values(geometry.attributes)) {
      assert.equal(attr.count, vertexCount)
      assert.ok(attr.array.every(Number.isFinite))
    }
    assert.ok(geometry.index.array.every(i => i < vertexCount))
  })
  assert.ok(meshes > 0)
  function sample(pose) {
    // Freeze both clocks: moving idle animation must not pass for a reaction.
    animal.animate(.75, 0, pose)
    return snapshot(o)
  }
  const rest = sample({})
  const actions = [{windup:.9}, {strike:.48}, {hurt:.87}, {death:.74}]
  const poses = actions.map(sample)
  assert.equal(new Set([rest,...poses].map(p => p.join(','))).size, 5)
  assert.deepEqual(sample({}), rest, 'reaction left parts in the wrong pose')
  animal.animate(1, .25, {speed:.72})
  assert.notDeepEqual(snapshot(o), rest)
}

// Use actual attack timing, pursuit, collision queries and animated actors.
// Replace the sounds, weapon effects and pilot damage sinks only.
function encounter(id, large, hz = 60) {
  const { pool, resources } = collection(id)
  const scene = new Group()
  const u = { ...pool.borrow(large), hp:100, base:0, cd:0, home:V() }
  scene.add(u.o)
  const hit = [], sounds = [], bolts = [], lines = [], flashes = []
  const step = 1 / hz
  let t = 0
  const env = {
    id, pos:V(0,0,42), vel:V(),
    world:{ distance:(p,d,range) => range },
    sfx:{ creature:(chapter,big,cue) => {
      assert.equal(chapter,id)
      assert.equal(big,large)
      sounds.push(cue)
    } },
    art:{
      breath:(p,q) => lines.push([p.clone(),q.clone()]),
      line:(p,q) => lines.push([p.clone(),q.clone()]),
      flash:p => flashes.push(p.clone()),
    },
    emit:(p,d,speed,damage) => {
      assert.ok(Math.abs(d.length()-1)<1e-6 && speed>0 && damage>0)
      // Sweep the projectile relative to a pilot maintaining that velocity.
      const start = p.clone().sub(env.pos)
      const relative = d.clone().multiplyScalar(speed).sub(motion)
      const path = new Line3(start,start.clone().addScaledVector(relative,3.1))
      bolts.push({direction:d.clone(),t,missSq:path.closestPointToPoint(V(),true,V()).lengthSq()})
    },
    hurtPilot:damage => hit.push(damage),
  }
  const motion = V()
  function advance(n=1) {
    for (let i=0;i<n;i++) {
      env.pos.addScaledVector(motion,step)
      t+=step
      animateCreature(u,step,t,env)
    }
  }
  function until(condition) {
    for (let i=0;i<5*hz;i++) {
      if (condition()) return
      advance()
    }
    assert.fail('attack or fall did not finish')
  }
  return {env,u,pool,resources,motion,advance,until,hit,sounds,lines,flashes,bolts}
}

function attack(id, large, dodge, hz) {
  const rig = encounter(id,large,hz)
  const { env,u,advance,until,hit,sounds,bolts } = rig
  advance()
  assert.deepEqual(sounds,['call'])
  env.pos.x += 2
  until(() => u.pose.windup > .77)
  const target = env.pos.clone()
  assert.deepEqual(u.attack.aim,target, 'did not track while preparing')
  assert.deepEqual([hit.length,bolts.length],[0,0])
  // A sustained sideways input at base cruise speed. No boost, roll
  // immunity or change to the enemy's current attack is involved.
  if (dodge) rig.motion.x = 25 * .85
  until(() => u.pose.strike > .1)
  assert.deepEqual(u.attack.aim,target, 'attack continued tracking after lock')
  until(() => !u.attack)
  assert.deepEqual(sounds,['call','strike'])
  assert.ok(u.cd > 0 && !u.pose.strike && !u.pose.windup)
  assert.ok(hit.every(n => n > 0))
  return rig
}

for (const id of chapters) {
  test(id+' models change pose, keep separate rigs and reuse their own resources on restart',()=>{
    const {pool,resources} = collection(id)
    const small = pool.borrow(false), other = pool.borrow(false), large = pool.borrow(true)
    assert.notEqual(small.o,other.o)
    assert.notEqual(small.o,large.o)
    assert.notEqual(species(id,true),species(id,false))
    const idle = snapshot(other.o)
    verifyModel(small,resources)
    verifyModel(large,resources)
    assert.deepEqual(snapshot(other.o),idle, 'one animal animated another')
    const count = resources.size
    pool.reset()
    assert.equal(pool.borrow(false).animal,small.animal)
    assert.equal(pool.borrow(true).animal,large.animal)
    assert.equal(resources.size,count)
  })

  for (const large of [false,true]) {
    const name = species(id,large)
    test(name+' cannot start an attack through a wall or when released',()=>{
      const {u,env,advance,sounds} = encounter(id,large)
      env.world.distance = (p,d,range) => Math.min(3,range)
      advance(60)
      assert.ok(!u.attack)
      env.world.distance = (p,d,range) => range
      u.immune = true
      advance(60)
      u.immune = false
      u.freed = true
      const height = u.o.position.y
      advance(60)
      assert.ok(u.o.position.y > height)
      assert.deepEqual(sounds,[])
    })

    test(name+' telegraphs its attack, hits a stationary pilot and misses a late sidestep',()=>{
      for (const hz of [30,60]) {
        const direct = attack(id,large,false,hz)
        const aside = attack(id,large,true,hz)
        assert.deepEqual(aside.hit,[])
        if (large && id==='pass') {
          // Check the emitted rays themselves. The owl delegates its damage
          // to the normal projectile loop instead of calling hurtPilot.
          assert.deepEqual(direct.hit,[])
          for (const {bolts} of [direct,aside]) {
            assert.equal(bolts.length,10)
            assert.equal(new Set(bolts.map(b=>b.t)).size,2)
            assert.equal(bolts.some(b=>b.missSq<5.4),bolts===direct.bolts)
            assert.notDeepEqual(bolts[2].direction,bolts[7].direction)
          }
        } else if (large && id==='forge') {
          assert.ok(direct.hit.length>=1 && direct.lines.length>0)
        } else {
          assert.equal(direct.hit.length,1,'a single bite or discharge should hit only once')
          if (large) assert.ok(direct.env.vel.z < 0, 'anglerfish should pull the pilot in')
          if (id==='archive' && !large) assert.deepEqual(direct.flashes,[direct.env.pos])
          else assert.ok(direct.u.o.position.z>direct.env.pos.z, 'dive did not cross the pilot')
        }
      }
    })

    test(name+' takes a hit, cancels its attack and completes its fall before reuse',()=>{
      const {u,pool,advance,until,hit,sounds,bolts,resources} = encounter(id,large)
      advance()
      u.pose.hurt=1
      advance()
      assert.ok(u.pose.hurt>0 && u.pose.hurt<1)
      until(()=>u.pose.windup>.64)
      assert.equal(u.pose.hurt,0)
      const y=u.o.position.y
      u.hp=0
      advance(20)
      assert.ok(u.pose.death>0 && u.pose.death<1 && !u.pose.windup && !u.pose.strike)
      assert.ok(u.o.visible && u.o.parent && u.o.position.y<y)
      assert.notEqual(pool.borrow(large).animal,u.animal, 'falling rig reused too early')
      until(()=>u.retired)
      assert.ok(!u.o.visible && !u.o.parent && !u.animal.busy)
      assert.equal(u.pose.death,1)
      assert.deepEqual(sounds,['call'])
      assert.deepEqual([hit.length,bolts.length],[0,0])
      const n = resources.size, replacement=pool.borrow(large)
      assert.equal(replacement.animal,u.animal)
      assert.equal(resources.size,n)
      advance(90)
      assert.ok(replacement.o.visible && replacement.animal.busy,'retired unit hid a recycled model')
    })
  }
}

test('the banded eagle survives both locks, leaves on its own and returns with the pilot',()=>{
  const {pool,resources}=collection('pass')
  const {path}=TRAILS.pass[4], pos=V(...path[0])
  const noop=()=>{}, units=[]
  const run=fieldMission('pass',4,TRAILS.pass[4],{
    pos,art:{line:noop},subtitle:noop,score:noop,supply:noop,
    sfx:{shieldBreak:noop,shieldRecharge:noop},
    spawn(kind,xyz,hp,name,objective){
      const model=kind==='messenger'?pool.borrow(false,true):{o:new Group()}
      const u={...model,kind,hp,max:hp,name,objective}
      u.o.position.fromArray(xyz)
      units.push(u)
      return u
    },
  })
  for(const p of path.slice(1,3)){pos.fromArray(p);run.update(.05)}
  const bird=units.find(u=>u.kind==='messenger')
  assert.ok(bird.immune && !bird.objective && bird.animal.messenger)
  verifyModel(bird,resources)
  const locks=units.filter(u=>u.kind==='clamp')
  assert.equal(locks.length,2)
  locks[0].hp=0
  run.update(.05)
  assert.ok(!bird.freed && bird.animal.busy)
  locks[1].hp=0
  run.update(.05)
  assert.ok(bird.freed && bird.animal.busy)
  for(let i=0;i<40;i++)run.update(.05)
  assert.ok(bird.retired && !bird.animal.busy)
  assert.notEqual(pool.borrow(false).o,bird.o)
  assert.equal(pool.borrow(false,true).o,bird.o)
})

for (const [id,big] of [['archive',true],['forge',false],['pass',false]]){
  test(species(id,big)+' banks after a missed dive and only rewards a timely roll',()=>{
    for(const hz of [30,60,120]){
      const {env,u,advance,until,motion,hit}=encounter(id,big,hz)
      let calls=0
      env.sfx.perfectDodge=()=>calls++
      advance()
      until(()=>u.pose.windup>.93)
      env.roll=.55
      motion.x=34
      advance(Math.round(hz*.55))
      env.roll=0
      motion.x=0
      until(()=>!u.attack)
      assert.deepEqual(hit,[])
      assert.equal(calls,1)
      assert.ok(u.turn&&u.pose.counter>0)
      assert.equal(counterDamage(u,10),13)
      const prev=u.o.position.clone(),dir=V(),prior=u.o.getWorldDirection(V())
      let bank=0
      for(let i=0;i<Math.ceil(COUNTER_TIME*hz);i++){
        advance()
        u.o.getWorldDirection(dir)
        assert.ok(prev.distanceTo(u.o.position)*hz<=46.01,'excess return speed')
        assert.ok(prior.angleTo(dir)*hz<=4.66,'abrupt turn')
        prev.copy(u.o.position);prior.copy(dir)
        bank=Math.max(bank,Math.abs(u.pose.bank))
      }
      assert.ok(bank>.85 && !u.turn)
      assert.equal(counterDamage(u,10),10)
      assert.equal(u.pose.counter,0)
      assert.equal(attack(id,big,true,hz).u.counter,0,'plain sidestep got a counter')
      assert.equal(attack(id,big,false,hz).u.counter,0,'taking damage got a counter')
    }
  })
}
