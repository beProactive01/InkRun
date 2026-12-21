import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Group, Mesh, Vector3 } from 'three'
import { bindWorld } from '../collision.js'
import { animateCreature, creaturePool, species } from '../creature-combat.js'
import { fieldMission } from '../wild-mission.js'
import { TRAILS } from '../wild-routes.js'

const V = (...args) => new Vector3(...args)
const noop = () => {}
const dt = 1 / 60

// Run the real actors and record the damage and the visible flame together,
// even if the effect is drawn after the damage callback in the same frame.
function encounter(id, large, distance = 42) {
  const pool = creaturePool(id, resource => resource)
  const u = { ...pool.borrow(large), base:0, cd:0, home:V(), hp:100 }
  const events = { hits:0, shots:0, flames:0 }
  const env = {
    id, pos:V(0,0,distance), vel:V(),
    world:{ distance:(a,d,range) => range },
    art:{
      line:noop, flash:noop,
      breath(from,to) {
        events.flames++
        events.tip = to.clone()
      },
    },
    sfx:{ creature:noop },
    emit:() => events.shots++,
    hurtPilot:() => events.hits++,
  }
  let t = 0
  function step() {
    events.tip = null
    animateCreature(u,dt,t+=dt,env)
  }
  function until(condition) {
    for (let i=0;i<480;i++) {
      if (condition()) return
      step()
    }
    assert.fail('expected combat event did not occur')
  }
  return {u,env,events,step,until}
}

test('the dragon cannot burn a distant pilot ahead of its growing flame',()=>{
  const {u,env,events,until} = encounter('forge',true,94)
  until(() => u.pose?.windup > .8)
  // Fly into the leading edge of the sweep just after the dragon commits.
  env.pos.x = -17
  until(() => events.flames > 0)
  until(() => events.hits || u.pose.strike >= .2)
  if (events.hits) assert.ok(events.tip && events.tip.z >= env.pos.z-6,
    'the pilot was hit beyond the visible end of the jet')
  env.pos.x = 0
  until(() => events.hits > 0) // The fully extended jet must still hurt.
})

for (const [id,large] of [['forge',true],['archive',false]]) {
  test(species(id,large)+' cannot hit a pilot behind cover after locking on',()=>{
    const {u,env,events,until} = encounter(id,large,39)
    const wall = new Mesh(new BoxGeometry(40,40,1))
    wall.position.z = 41
    env.world = bindWorld(wall,[wall.material])
    until(() => u.pose?.windup > .8)
    env.pos.z = 44
    until(() => u.pose.strike > .2)
    until(() => !u.pose.strike)
    assert.equal(events.hits,0)
  })
}

for (const [id,large] of [['archive',true],['forge',false],['pass',false]]) {
  test(species(id,large)+' cannot deal new contact damage after finishing a lunge',()=>{
    const {u,env,events,until} = encounter(id,large)
    until(() => u.pose?.windup > .8)
    env.pos.x += 19
    until(() => u.pose.strike > .8)
    assert.equal(events.hits,0,'the lunge should have missed')
    // Deliberately overlap the turning actor throughout its recovery.
    until(() => {
      env.pos.copy(u.o.position)
      return !u.pose.strike
    })
    assert.equal(events.hits,0)
  })
}

test('a half-health shield interrupts the owl and releases its attack pose',()=>{
  let owl
  const units = [], route = TRAILS.pass.at(-1), pos = V(...route.path[0])
  const run = fieldMission('pass',TRAILS.pass.length-1,route,{
    pos, subtitle:noop, score:noop, supply:noop, art:{line:noop,flash:noop},
    sfx:{shieldBreak:noop,shieldRecharge:noop,relayClear:noop},
    spawn(kind,xyz,hp,name,objective) {
      if (kind==='beast') owl = encounter('pass',true)
      const actor = kind==='beast' ? owl.u : {o:new Group(),animal:{}}
      Object.assign(actor,{kind,hp,max:hp,name,objective,home:V(...xyz),radius:5,
        device:['case','beacon','probe','scout'].includes(kind)})
      actor.o.position.fromArray(xyz)
      units.push(actor)
      return actor
    },
  })
  // Clear the approach, then exercise the mission's actual shield trigger.
  for (let i=0;i<120 && !units.some(a=>a.elite);i++) {
    const next = units.find(a=>a.hp && a.objective && a.device)
    if (next) pos.copy(next.o.position)
    for (const a of units) if (!a.device && !a.immune) a.hp=0
    run.update(dt)
  }
  const {u,env,events,until,step} = owl
  assert.ok(u.elite)
  env.pos = pos.copy(u.home).add(V(0,0,42))
  until(() => u.pose?.strike > .3)
  const before = events.shots
  u.hp = u.max/2
  run.update(dt)
  assert.ok(u.immune)
  for (let i=0;i<120;i++) step()
  assert.equal(events.shots,before)
  assert.ok(!u.pose.windup && !u.pose.strike, 'interrupted pose persisted under the shield')
})
