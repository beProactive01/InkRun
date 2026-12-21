import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { ARCHIVE_RESCUE } from '../archive-route.js'
import { ESCORT_PATH } from '../forge-route.js'
import {
  boatRescue, trainRescue, ESCORT_LENGTH, ESCORT_SPEED, FOLLOW_RANGE, SHIELD_RANGE,
} from '../operation-rescue.js'

// Use the real objectives and path, replacing only the scene, effects and pilot.
function mission(create) {
  const pos = new Vector3(), units = [], damage = []
  function spawn(kind, where, hp, name, objective) {
    const o = { position: new Vector3(...where), visible: true }
    const unit = { kind, o, name, objective, hp, max: hp, halo: {} }
    units.push(unit)
    return unit
  }
  const noop = () => {}
  const run = create({
    pos, spawn, hurtPilot: amount => damage.push(amount), subtitle: noop,
    art: { line: noop, flash: noop }, map: { escort: { update: noop } },
    sfx: { relayClear: noop, sniperWarn: noop, shieldBreak: noop, shieldHit: noop, shieldRecharge: noop, subBossAlert: noop },
  })
  const alive = kind => units.filter(u => u.kind === kind && u.hp > 0)
  let time = 0
  function advance(seconds, follow = false) {
    const step = .05
    for (let i = 0; i < Math.round(seconds / step) && !run.done; i++) {
      if (follow) pos.copy(run.boat.o.position)
      time += step
      run.update(step, time)
    }
  }
  return { pos, units, damage, run, alive, advance }
}

function board(route) {
  const m = mission(trainRescue)
  const { pos, run, alive, advance } = m
  pos.fromArray(ARCHIVE_RESCUE.entry)
  advance(1)
  const gates = alive('route')
  assert.equal(gates.length, 2)
  assert.equal(run.route, 'both')
  pos.fromArray(ARCHIVE_RESCUE[route][0])
  advance(.05)
  assert.equal(run.route, route)
  assert.ok(gates.every(g => !g.hp && !g.o.visible))
  pos.fromArray(ARCHIVE_RESCUE[route === 'inside' ? 'outside' : 'inside'][0])
  advance(.05)
  assert.equal(run.route, route)
  return m
}

function extract({ pos, run, alive, advance }, route) {
  assert.equal(alive('capsule').length, 1)
  assert.ok(!run.done)
  pos.fromArray(ARCHIVE_RESCUE.exit)
  const drones = alive('drone').length
  advance(5)
  assert.ok(run.capture > 0 && run.capture < 1)
  assert.ok(alive('drone').length > drones)
  const saved = run.capture, reinforcements = alive('drone').length
  pos.x += 15
  advance(11)
  assert.equal(run.capture, saved)
  assert.ok(!run.done)
  pos.fromArray(ARCHIVE_RESCUE.exit)
  advance(5.1)
  assert.equal(alive('drone').length, reinforcements)
  assert.equal(run.done, true)
  assert.equal(run.progress, 1)
  assert.deepEqual(run.result(), { route })
}

test('inside the train, leaving pauses power transfer but the electrical pulse still fires', () => {
  const m = board('inside')
  const { pos, run, alive, advance, damage } = m
  assert.equal(alive('seal').length, 0)
  const first = alive('switch')[0]
  pos.copy(first.o.position)
  advance(1.3)
  assert.ok(run.pulse && run.pulse.left > 0)
  const saved = run.capture
  pos.x += 9
  advance(5)
  assert.equal(run.capture, saved)
  assert.equal(run.pulse, null)
  assert.deepEqual(damage, [])
  pos.copy(first.o.position)
  advance(3.3)
  assert.equal(first.hp, 0)
  assert.equal(run.capture, 0)
  assert.equal(alive('capsule').length, 0)
  const second = alive('switch')[0]
  pos.copy(second.o.position)
  advance(1.3)
  assert.ok(run.pulse)
  assert.deepEqual(damage, [])
  advance(3.3)
  assert.equal(damage.length, 1)
  assert.ok(damage[0] > 0)
  assert.equal(alive('switch').length, 0)
  extract(m, 'inside')
})

test('on the roof, both locks must break before either crew member can be rescued', () => {
  const m = board('outside')
  const { pos, alive, advance } = m
  assert.equal(alive('switch').length, 0)
  const locks = alive('seal')
  assert.equal(locks.length, 2)
  assert.ok(locks.every(u => u.door))
  pos.fromArray(ARCHIVE_RESCUE.exit)
  locks[1].hp = 0
  advance(11)
  assert.equal(alive('capsule').length, 0)
  locks[0].hp = 0
  advance(.05)
  extract(m, 'outside')
})

test('the boat waits for a distant pilot, then resumes with 60% protection only at close range', () => {
  const { run, pos, advance } = mission(boatRescue)
  const boat = run.boat
  const at = boat.o.position
  assert.ok(at.distanceTo(new Vector3(...ESCORT_PATH[0])) < 1e-6)
  pos.copy(at)
  pos.x += FOLLOW_RANGE + 1
  advance(2)
  assert.equal(run.progress, 0)
  assert.equal(run.velocity.lengthSq(), 0)
  assert.equal(run.guarded, false)
  pos.copy(at)
  pos.x += SHIELD_RANGE + 1
  advance(.05)
  assert.ok(run.progress > 0)
  assert.equal(run.guarded, false)
  const hit = boat.max * .1
  run.hit(hit)
  assert.ok(Math.abs(run.result().health - .9) < 1e-8)
  advance(.1, true)
  assert.equal(run.guarded, true)
  run.hit(hit)
  assert.ok(Math.abs(run.result().health - .86) < 1e-8)
  const pause = at.clone(), progress = run.progress
  pos.x += FOLLOW_RANGE + 5
  advance(2)
  assert.equal(run.progress, progress)
  assert.ok(at.equals(pause))
  assert.equal(run.velocity.lengthSq(), 0)
  assert.equal(run.guarded, false)
  advance(.5, true)
  assert.ok(run.progress > progress && run.velocity.lengthSq() > 0)
})

test('nearby interceptor wrecks repair 8% of the hull without overhealing or reviving the boat', () => {
  const { run, pos, units, advance } = mission(boatRescue)
  advance(1, true)
  const { boat } = run
  const [far, near] = units.filter(u => u.huntsBoat)
  run.hit(boat.max * .3)
  const damaged = run.result().health
  pos.copy(far.o.position)
  pos.x += 23
  far.hp = 0
  run.salvage(far)
  assert.equal(run.result().health, damaged)
  pos.copy(near.o.position)
  near.hp = 0
  run.salvage(near)
  assert.ok(Math.abs(run.result().health - damaged - .08) < 1e-8)

  advance(ESCORT_LENGTH / ESCORT_SPEED + 1, true)
  const [finalRepair, tooLate] = units.filter(u => u.huntsBoat && u.hp > 0)
  pos.copy(finalRepair.o.position)
  finalRepair.hp = 0
  run.salvage(finalRepair)
  assert.equal(run.result().health, 1)
  run.hit(boat.max * 3)
  pos.copy(tooLate.o.position)
  tooLate.hp = 0
  run.salvage(tooLate)
  assert.equal(run.result().health, 0)
})

test('all three ambushes block the escort, including the last interceptor at the launch ramp', () => {
  const { pos, units, run, advance } = mission(boatRescue)
  let previous = 0
  for (let wave = 1; wave <= 3; wave++) {
    // More than enough time to traverse the entire path without an ambush.
    advance(ESCORT_LENGTH / ESCORT_SPEED + 1, true)
    assert.equal(run.wave, wave)
    assert.ok(run.progress > previous)
    assert.ok(!run.done)
    const enemies = units.filter(u => u.huntsBoat && u.hp > 0)
    assert.ok(enemies.length > 1)
    const last = enemies.pop()
    for (const enemy of enemies) enemy.hp = 0
    previous = run.progress
    advance(1, true)
    assert.equal(run.progress, previous)
    assert.equal(run.wave, wave)
    assert.ok(!run.done)
    last.hp = 0
  }
  assert.equal(run.progress, 1)
  assert.ok(run.boat.o.position.distanceTo(new Vector3(...ESCORT_PATH.at(-1))) < 1e-6)
  pos.x += FOLLOW_RANGE + 1
  advance(.1)
  assert.ok(!run.done)
  advance(.1, true)
  assert.equal(run.done, true)
  assert.deepEqual(run.result(), { health: 1 })
})

test('release thrust just inside 22 m and catch up without losing the tow during acceleration',()=>{
  const {pos,run,advance}=mission(boatRescue)
  const at=run.boat.o.position
  const vel=new Vector3(), desired=new Vector3()
  const direction=new Vector3().fromArray(ESCORT_PATH[1]).sub(at).normalize()
  pos.copy(at).addScaledVector(direction,-21.95)
  let widest=0
  for(let step=0;step<70;step++){
    run.follow(desired.setScalar(0),false)
    vel.lerp(desired,1-Math.exp(-7*.05))
    pos.addScaledVector(vel,.05)
    advance(.05)
    widest=Math.max(widest,pos.distanceTo(at))
  }
  assert.ok(widest>22 && widest<26)
  assert.ok(run.guarded && pos.distanceTo(at)<19)
  // Manual steering breaks the link. Releasing thrust outside the shield
  // must not silently start a second tow.
  run.follow(desired.set(1,0,1),true)
  assert.deepEqual(desired.toArray(),[1,0,1])
  pos.copy(at).addScaledVector(direction,-23)
  run.follow(desired.setScalar(0),false)
  assert.equal(desired.length(),0)
})
