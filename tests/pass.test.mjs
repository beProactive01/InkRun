import test from 'node:test'
import assert from 'node:assert/strict'
import { Object3D, Vector3 } from 'three'
import { PASS, gunship, passMission } from '../pass-mission.js'
import { COURSE_VERSION, OPERATIONS, settleOperation } from '../instance-content.js'
import { readProgress } from '../progression.js'

const def = OPERATIONS.pass
const step = .05

// Keep real world transforms, swept crossings and timers. Only substitute
// rendering, sound and the hit results the main combat loop normally supplies.
function scene(stage) {
  const pos = new Vector3(...def.checkpoints[stage])
  const units = [], lines = [], signals = [], damage = []
  const noop = () => {}
  function spawn(kind, where, hp, name, objective = false) {
    const o = new Object3D()
    o.position.fromArray(where)
    const unit = { kind, o, hp, name, objective, immune: false, raised: false }
    units.push(unit)
    return unit
  }
  const art = { flash: noop, line: (a, b) => lines.push([a.clone(), b.clone()]) }
  const sfx = {
    relayClear: noop, shieldBreak: noop, shieldRecharge: noop, sniperWarn: noop,
    bossLaser: noop, bridgeSignal: index => signals.push(index),
  }
  const live = kind => units.filter(u => u.kind === kind && u.hp > 0)
  return { pos, spawn, units, live, lines, damage, signals, art, sfx, subtitle: noop, hurtPilot: n => damage.push(n) }
}

function mission(stage) {
  const env = scene(stage)
  const run = passMission(stage, env)
  function fly(xyz, seconds = step) {
    env.pos.fromArray(xyz)
    for (let i = 0; i < Math.round(seconds / step); i++) run.update(step)
  }
  return { ...env, fly, run }
}

function destroy(unit) {
  assert.ok(unit.hp > 0 && !unit.immune)
  unit.hp = 0
  unit.o.visible = false
}

test('each mine stays linked to its own guard, then the pilot must reach the power box', () => {
  const { run, live, lines, fly } = mission(0)
  for (const xyz of PASS.mines) {
    assert.equal(live('mine').length, 1)
    const [mine] = live('mine'), [guard] = live('guard')
    assert.deepEqual(mine.o.position.toArray(), xyz)
    run.update(step)
    assert.deepEqual(lines.at(-1), [guard.o.position, mine.o.position])
    assert.ok(guard.objective && mine.immune && !mine.objective)
    destroy(guard)
    const count = lines.length
    run.update(step)
    assert.equal(lines.length, count)
    assert.ok(mine.objective && !mine.immune)
    destroy(mine)
    run.update(step)
    assert.equal(run.done, false)
  }
  assert.equal(live('mine').length, 0)
  const [box] = live('reader')
  const at = box.o.position
  fly([at.x + 13, at.y, at.z])
  assert.equal(run.done, false)
  fly(at.toArray())
  assert.equal(run.done, true)
})

test('a boost across the ring counts in reverse, while crossing outside its rim does not', () => {
  const { live, fly, run, signals } = mission(1)
  const [gate] = live('conduit')
  const normal = gate.o.getWorldDirection(new Vector3())
  const side = new Vector3(0, 1, 0).cross(normal).normalize()
  const point = (d, offset) => gate.o.position.clone().addScaledVector(normal, d).addScaledVector(side, offset).toArray()
  fly(point(12, 10))
  fly(point(-12, 10))
  assert.equal(run.progress, 0)
  fly(point(-12, 0))
  fly(point(12, 0))
  assert.equal(run.progress, 1 / PASS.circuit.length)
  assert.deepEqual(signals, [0])
  assert.equal(gate.o.visible, false)
})

test('timeout restores the last ring, not the next one, and flying back reconnects the circuit', () => {
  const { run, fly, live, signals } = mission(1)
  const gates = live('conduit')
  const visible = () => gates.flatMap((u, i) => u.o.visible ? [i + 1] : [])
  for (const xyz of PASS.circuit.slice(0, 3)) fly(xyz)
  assert.deepEqual(visible(), [4, 5])
  const halfway = gates[2].o.position.clone().lerp(gates[3].o.position, .5).toArray()
  fly(halfway, 6)
  assert.ok(run.warning)
  run.update(0)
  assert.equal(run.progress, 3 / gates.length)
  fly(halfway, 2.1)
  assert.equal(run.progress, 2 / gates.length)
  assert.deepEqual(visible(), [3, 4])
  assert.ok(gates[2].hp && gates[2].objective && !gates[3].objective)
  // Let the pilot take longer than one span to turn around while offline.
  fly(PASS.circuit[3], 9)
  assert.equal(run.progress, 2 / gates.length)
  assert.equal(run.warning, '')
  assert.deepEqual(visible(), [3, 4])
  // Both endpoints lie outside ring 3. The return segment crosses its centre.
  fly(gates[2].o.position.clone().lerp(gates[1].o.position, .5).toArray())
  assert.equal(run.progress, 3 / gates.length)
  assert.equal(run.warning, '')
  for (const xyz of PASS.circuit.slice(3)) fly(xyz)
  assert.ok(run.done)
  assert.equal(run.progress, 1)
  assert.deepEqual(visible(), [])
  run.update(step)
  assert.deepEqual(signals, [0, 1, 2, 2, 3, 4, undefined])
})

for (const worker of [false, true]) {
  test(worker ? 'lifting the worker saves progress and disables the left engine' : 'opening the bridge directly leaves both engines active', () => {
    const { run, fly, live, units } = mission(2)
    if (worker) {
      fly(PASS.worker, 4)
      const saved = run.lift
      assert.ok(saved > 0 && saved < 1)
      fly(def.checkpoints[2], 9)
      assert.equal(run.lift, saved)
      fly(PASS.worker, 4.1)
      assert.equal(live('lift').length, 0)
      assert.ok(!run.done)
    }
    const initial = units.length
    fly(PASS.lever, 5)
    const reinforcements = units.length, saved = run.progress
    assert.ok(reinforcements > initial && saved > 0 && saved < 1)
    fly(def.checkpoints[2], 11)
    assert.equal(run.progress, saved)
    assert.ok(!run.done)
    fly(PASS.lever, 5.1)
    assert.ok(run.done)
    assert.equal(units.length, reinforcements)
    assert.deepEqual(run.result(), { worker })

    const env = scene(3)
    const boss = env.spawn('boss', def.bossPos, 100, def.boss, true)
    const ship = gunship({ ...env, boss, ...run.result() })
    boss.raised = true
    ship.raise()
    assert.ok(boss.immune && !boss.objective)
    assert.equal(ship.wings.length, 2)
    const [left, right] = ship.wings
    assert.ok(left.o.position.x < boss.o.position.x && right.o.position.x > boss.o.position.x)
    const offsets = ship.wings.map(u => u.o.position.clone().sub(boss.o.position))
    boss.o.position.add(new Vector3(18, 4, 2))
    boss.o.rotation.set(.35, 1.1, 0)
    ship.sync()
    for (const [i, wing] of ship.wings.entries()) {
      const expected = offsets[i].applyQuaternion(boss.o.quaternion).add(boss.o.position)
      assert.ok(wing.o.position.distanceTo(expected) < 1e-6)
      assert.ok(wing.o.quaternion.equals(boss.o.quaternion))
    }
    ship.update(step)
    assert.equal(env.live('engine').length, worker ? 1 : 2)
    if (worker) assert.ok(!left.o.visible && !left.hp)
    else destroy(left)
    ship.update(step)
    assert.ok(boss.immune && right.hp)
    destroy(right)
    ship.update(step)
    assert.ok(!boss.immune && boss.objective)
  })
}

test('sweeps lock the original altitude and can be dodged above or below both rails', () => {
  for (const dy of [0, 6.9, 8, -8]) {
    const env = scene(3)
    const boss = env.spawn('boss', def.bossPos, 100, def.boss)
    boss.raised = dy === 6.9 || dy === -8
    const ship = gunship({ ...env, boss })
    for (let i = 0; i < 100 && !ship.sweep; i++) ship.update(step)
    const h = env.pos.y
    assert.equal(ship.sweep?.height, h)
    assert.deepEqual(env.damage, [])
    const rails = env.lines.filter(([a, b]) => a.y === b.y && a.x < 0 && b.x > 0)
    assert.deepEqual(rails.map(([a]) => a.y), [h - 7, h + 7])
    env.pos.y += dy
    env.pos.x += 20
    ship.update(step)
    assert.equal(ship.sweep.height, h)
    for (let i = 0; i < 60 && ship.sweep; i++) ship.update(step)
    assert.equal(ship.sweep, null)
    assert.equal(env.damage.length, Math.abs(dy) < 7 ? 1 : 0)
    assert.ok(env.damage.every(n => n > 0))
  }
})

test('saving the worker pays once on first clear, a replay, or an imported legacy save', () => {
  const reload = state => readProgress(JSON.parse(JSON.stringify(state)))
  const run = (state, worker) => settleOperation(state, def, 90, { worker })
  const rescued = { alloy: 0, cores: 0 }
  assert.equal(run(rescued, true).cores, def.cores + 1)
  assert.equal(run(reload(rescued), true).cores, 0)
  const direct = { alloy: 0, cores: 0 }
  assert.deepEqual(run(direct, false), { first: true, alloy: 1560, cores: 8, xp: 980, time: 90, challenge: '' })
  const legacy = reload({ alloy: 25, cores: 3, operations: {
    archive: { best: 77, clears: 1 }, pass: { best: 49, clears: 2 },
  } })
  for (const state of [reload(direct), legacy]) {
    const before = state.cores
    const result = run(state, true)
    assert.ok(result.challenge && !result.first)
    assert.deepEqual([result.alloy, result.xp, result.cores], [546, 343, 1])
    const saved = reload(state)
    assert.equal(saved.operations.pass.version, COURSE_VERSION)
    assert.equal(saved.operations.pass.workerSaved, true)
    assert.equal(run(saved, false).cores, 0)
    assert.equal(run(saved, true).challenge, '')
    assert.equal(saved.cores, before + 1)
  }
  assert.equal(legacy.operations.pass.previousBest, 49)
  assert.equal(legacy.operations.pass.best, 90)
  assert.equal(legacy.operations.pass.clears, 3)
  assert.deepEqual(legacy.operations.archive, { best: 77, clears: 1 })
  const paid = reload({ alloy: 0, cores: 6, operations: { pass: { best: 83, clears: 1, workerSaved: true } } })
  assert.equal(run(paid, true).cores, 0)
  assert.equal(paid.cores, 6)
})
