import test from 'node:test'
import assert from 'node:assert/strict'
import { quickReloadReady, foeLimits, reactorHp, syncFoeLimits } from '../combat.js'
import { DIFFICULTIES } from '../progression.js'

const guardian = { kind: 'boss', region: 'citadel', hpBase: 310 }

test('equipment changes retain region scaling and fractional combat damage', () => {
  const foe = {
    ...guardian, maxHp: 552, hp: 480.6, weakpoint: {}, weakHp: 97.3,
    acsMax: 145, acs: 17.1,
  }
  const before = { ...foe }
  syncFoeLimits(foe, 1, DIFFICULTIES.standard.enemyHp)
  assert.deepEqual(foe, before)
  assert.equal(foeLimits({ kind: 'dreadnought', region: 'trench', hpBase: 270 }, 1, 1).maxHp, 643)
})

test('arena, bounty and Apex encounters ignore only regional scaling', () => {
  for (const tag of ['arenaTag', 'bountyTag', 'isApex']) {
    const foe = { ...guardian, [tag]: true }
    assert.equal(foeLimits(foe, 1, 1).maxHp, 310)
    const scale = DIFFICULTIES.ace.enemyHp
    assert.equal(foeLimits(foe, 2, scale).maxHp, Math.round(310 * 1.35 * scale))
  }
})

test('threat and difficulty changes preserve hull, reactor and posture fractions', () => {
  const foe = {
    ...guardian, maxHp: 552, hp: 138, weakpoint: {}, weakHp: 66,
    acsMax: 145, acs: 72.5,
  }
  syncFoeLimits(foe, 3, DIFFICULTIES.inferno.enemyHp)
  assert.equal(foe.maxHp, Math.round(310 * 1.7 * 1.62 * 1.78))
  assert.equal(foe.acsMax, 203)
  assert.equal(foe.hp / foe.maxHp, 0.25)
  assert.equal(foe.weakHp / reactorHp(foe.maxHp), 0.5)
  assert.equal(foe.acs / foe.acsMax, 0.5)
})

test('lowering threat does not kill low-health ships or repair broken reactors', () => {
  const foe = {
    ...guardian, ...foeLimits(guardian, 5, 1), hp: 0.2, acs: 0,
    weakpoint: {}, weakBroken: true, weakHp: 0,
  }
  syncFoeLimits(foe, 1, 1)
  assert.ok(foe.hp > 0 && foe.hp < 0.2)
  assert.equal(foe.weakHp, 0)
  foe.hp = 0
  syncFoeLimits(foe, 2, 1)
  assert.equal(foe.hp, 0)
})

test('active reload accepts the entire yellow interval, including both edges', () => {
  assert.deepEqual([.3799, .38, .53, .68, .6801].map(quickReloadReady), [false, true, true, true, false])
})
