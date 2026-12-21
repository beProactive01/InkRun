import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { GATE_RADIUS, PRECISION_RADIUS, WIND_COURSE, advanceTrial, crossGate, recordTrial } from '../trials.js'
import { createTrialGates } from '../trial-gates.js'
const v = (x, z) => new Vector3(x, 0, z)
const gate = { pos: v(0, 0), normal: v(0, 1) }

test('gates require a plane crossing within the rim and allow a reverse recovery', () => {
  assert.equal(crossGate(v(0, 1), v(0, 0.1), gate), null)
  assert.equal(crossGate(v(-2, 0), v(2, 0), gate), null)
  assert.equal(crossGate(v(10, 1), v(10, -1), gate), null)
  assert.deepEqual(crossGate(v(GATE_RADIUS, -3), v(GATE_RADIUS, 1), gate), { at: 0.75, precise: false })
  assert.deepEqual(crossGate(v(PRECISION_RADIUS, 50), v(PRECISION_RADIUS, -50), gate), { at: 0.5, precise: true })
})

test('idle, pause and partial first and last frames are scored at the crossing', () => {
  const trial = { nextIdx: 0, elapsed: 0, precise: 0, rings: [gate, { ...gate, pos: v(0, -20) }] }
  advanceTrial(trial, v(0, 10), v(0, 10), 12)
  assert.equal(trial.elapsed, 0)
  advanceTrial(trial, v(0, 1), v(0, -3), 1)
  advanceTrial(trial, v(0, -3), v(0, -22), 0)
  assert.equal(trial.nextIdx, 1)
  advanceTrial(trial, v(0, -3), v(6, -18), 4)
  advanceTrial(trial, v(6, -18), v(6, -22), 1)
  assert.equal(trial.elapsed, 5.25)
  assert.equal(trial.precise, 1)
  assert.equal(trial.nextIdx, 2)
})

test('the visible gate plane matches the detector through every bend', () => {
  const group = createTrialGates(new Scene())
  const rings = group.build(WIND_COURSE)
  for (const [i, r] of rings.entries()) {
    assert.deepEqual(rings.filter(g => g.mesh.visible), rings.slice(i, i + 2))
    assert.equal(r.mesh.geometry, rings[0].mesh.geometry)
    if (rings[i + 1]) assert.notEqual(rings[i + 1].mesh.geometry, r.mesh.geometry)
    const normal = v(0, 1).applyQuaternion(r.mesh.quaternion)
    assert.ok(normal.distanceTo(r.normal) < 1e-6)
    const from = r.pos.clone().addScaledVector(normal, 8)
    const to = r.pos.clone().addScaledVector(normal, -8)
    assert.ok(crossGate(from, to, r).precise)
    group.pass(rings, i)
    assert.equal(r.mesh.visible, false)
  }
})

test('gold, precision and finish pay once in either order, even across a reload', () => {
  const run = (state, elapsed, precise) => recordTrial(state, { course: WIND_COURSE, elapsed, precise })
  const state = {}
  assert.equal(run(state, 15, 4).cores, 1)
  assert.equal(run(state, 16, 6).cores, 1)
  assert.equal(run(state, 10.003, 1).cores, 1)
  assert.equal(state.trialBests.trial_windfarm, 10)
  assert.equal(state.trialPrecision.trial_windfarm, 6)
  assert.equal(run(JSON.parse(JSON.stringify(state)), 8, 8).cores, 0)
  const direct = {}
  assert.equal(run(direct, 9, 8).cores, 3)
  assert.equal(run(direct, 9, 8).newBest, false)
  assert.equal(run(direct, 7, 5).alloy, 42)
  const legacy = { trialBests: { trial_windfarm: 9 } }
  assert.equal(run(legacy, 9, 8).cores, 1)
})
