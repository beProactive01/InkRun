import test from 'node:test'
import assert from 'node:assert/strict'
import { COURSE_VERSION, OPERATIONS, settleOperation, recordCheckpoint, operationCheckpoint } from '../instance-content.js'
import { loadProgress, readProgress, saveProgress } from '../progression.js'

const reload = state => readProgress(JSON.parse(JSON.stringify(state)))

test('each story has a rescue checkpoint before the final battle', () => {
  for (const def of Object.values(OPERATIONS)) {
    assert.equal(def.checkpoints.length, 4)
    assert.notDeepEqual(def.checkpoints[2], def.checkpoints[3])
    assert.ok(def.rescue.length && def.rescue.every(line => line.trim()))
  }
})

test('legacy v4 pilots keep equipment, currency and old course records on first load', () => {
  const legacy = { alloy:503, cores:5, livery:2, trialBests:{trial_canyon:19.55} }
  const store = new Map([['inkrun_sandbox_v4',JSON.stringify(legacy)]])
  globalThis.localStorage = {
    getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k),
  }
  try {
    const pilot = loadProgress()
    assert.deepEqual(pilot.operations,{})
    assert.deepEqual(pilot.trialPrecision,{})
    assert.deepEqual(pilot.trialBests,legacy.trialBests)
    assert.equal(pilot.alloy,503)
    assert.equal(pilot.livery,2)
    settleOperation(pilot,OPERATIONS.forge,83.25)
    saveProgress(pilot)
    const loaded=loadProgress()
    assert.deepEqual(loaded.operations,{forge:{version:COURSE_VERSION,clears:1,best:83.25}})
    assert.equal(loaded.cores,12)
    assert.deepEqual(loaded.trialBests,legacy.trialBests)
  } finally { delete globalThis.localStorage }
})

test('each story has an independent best time and first clear, including out-of-order play',()=>{
  const state={alloy:0,cores:0}
  const run=(id,t)=>settleOperation(state,OPERATIONS[id],t)
  assert.deepEqual(run('forge',120),{first:true,alloy:1370,cores:7,xp:880,time:120,challenge:''})
  assert.deepEqual(run('forge',130),{first:false,alloy:480,cores:0,xp:308,time:130,challenge:''})
  assert.deepEqual(run('archive',80),{first:true,alloy:1180,cores:6,xp:780,time:80,challenge:''})
  assert.deepEqual(run('archive',59.558),{first:false,alloy:413,cores:0,xp:273,time:59.56,challenge:''})
  assert.deepEqual(state.operations,{
    archive:{version:COURSE_VERSION,clears:2,best:59.56},
    forge:{version:COURSE_VERSION,clears:2,best:120},
  })
  assert.equal(state.alloy,3443)
  assert.equal(state.cores,13)
  assert.equal(state.career.totalAlloyEarned,state.alloy)
})

test('three-stage records survive a slower first rescue run without paying first-clear rewards twice', () => {
  const old = {
    archive: { clears: 2, best: 41.25 },
    forge: { clears: 3, best: 56, version: COURSE_VERSION - 1 },
  }
  const state = reload({ alloy: 10, cores: 2, operations: old })
  const train = settleOperation(state, OPERATIONS.archive, 95, { route: 'inside' })
  const boat = settleOperation(state, OPERATIONS.forge, 105, { health: .62 })
  assert.equal(train.first, false)
  assert.equal(boat.first, false)
  assert.equal(state.cores, 2)
  assert.equal(state.alloy, 10 + 413 + 480)
  assert.deepEqual(state.operations.archive, {
    version: COURSE_VERSION, clears: 3, previousBest: 41.25, best: 95, routes: { inside: true },
  })
  assert.deepEqual(state.operations.forge, {
    version: COURSE_VERSION, clears: 4, previousBest: 56, best: 105, boatBest: 62,
  })
  const loaded = reload(state)
  settleOperation(loaded, OPERATIONS.archive, 88, { route: 'inside' })
  settleOperation(loaded, OPERATIONS.forge, 110, { health: .68 })
  assert.equal(loaded.operations.archive.previousBest, 41.25)
  assert.equal(loaded.operations.archive.best, 88)
  assert.equal(loaded.operations.forge.previousBest, 56)
  assert.equal(loaded.operations.forge.best, 105)
  assert.equal(loaded.operations.forge.boatBest, 68)
})

test('both train routes pay one extra core in either order, even across reloads', () => {
  for (const [first, second] of [['inside', 'outside'], ['outside', 'inside']]) {
    let state = { alloy: 0, cores: 0 }
    const run = route => settleOperation(state, OPERATIONS.archive, 90, { route })
    assert.equal(run(first).cores, 6)
    assert.equal(run(first).cores, 0)
    assert.deepEqual(state.operations.archive.routes, { [first]: true })
    state = reload(state)
    const reward = run(second)
    assert.ok(reward.challenge)
    assert.equal(reward.cores, 1)
    state = reload(state)
    assert.equal(run(second).challenge, '')
    assert.equal(run(first).cores, 0)
    assert.equal(state.cores, 7)
    assert.deepEqual(state.operations.archive.routes, { inside: true, outside: true })
  }
})

test('the boat bonus starts at 75%, stacks with first clear and cannot be farmed', () => {
  const first = { alloy: 0, cores: 0 }
  assert.equal(settleOperation(first, OPERATIONS.forge, 97, { health: .75 }).cores, 8)
  assert.equal(settleOperation(first, OPERATIONS.forge, 96, { health: 1 }).cores, 0)

  let state = { alloy: 0, cores: 0 }
  const run = health => settleOperation(state, OPERATIONS.forge, 90, { health })
  assert.equal(run(.74999).cores, 7)
  assert.equal(state.operations.forge.boatBest, 74)
  const reward = run(.75)
  assert.equal(reward.cores, 1)
  assert.ok(reward.challenge)
  assert.equal(state.operations.forge.boatBest, 75)
  state = reload(state)
  assert.equal(run(.6).cores, 0)
  assert.equal(state.operations.forge.boatBest, 75)
  assert.equal(run(.959).challenge, '')
  assert.equal(state.operations.forge.boatBest, 95)
  assert.equal(state.cores, 8)
})

test('difficulty scales only alloy, with one rounding step after the 35% replay multiplier', () => {
  // 1370 × .35 × 1.35 rounds to 647. Rounding the replay first would give 648.
  for (const [difficulty, initial, replay, trainInitial, trainReplay] of [
    ['standard', 1370, 480, 1180, 413], ['ace', 1850, 647, 1593, 558], ['inferno', 2466, 863, 2124, 743],
  ]) {
    const state = { difficulty, threatLevel: 3, alloy: 19, cores: 0, career: { totalAlloyEarned: 90 } }
    const run = () => settleOperation(state, OPERATIONS.forge, 86, { health: .81 })
    const a = run(), b = run()
    assert.deepEqual([a.alloy, a.xp, a.cores], [initial, 880, 8], difficulty)
    assert.deepEqual([b.alloy, b.xp, b.cores], [replay, 308, 0], difficulty)
    assert.equal(state.alloy, 19 + initial + replay)
    assert.equal(state.career.totalAlloyEarned, 90 + initial + replay)
    const train = () => settleOperation(state, OPERATIONS.archive, 90, { route: 'outside' })
    const c = train(), d = train()
    assert.deepEqual([c.alloy, c.xp, c.cores], [trainInitial, 780, 6], difficulty)
    assert.deepEqual([d.alloy, d.xp, d.cores], [trainReplay, 273, 0], difficulty)
  }
})

test('mid-course saves survive relaunch and another chapter without paying early or rolling back',()=>{
  let state=reload({alloy:4,cores:2})
  assert.equal(recordCheckpoint(state,'archive',0,12,{}),false)
  recordCheckpoint(state,'archive',5,204.5,{})
  recordCheckpoint(state,'pass',13,318.2,{worker:false})
  state=reload(state)
  assert.equal(recordCheckpoint(state,'archive',1,9,{}),false)
  assert.equal(operationCheckpoint(state,'archive').time,204.5)
  assert.equal(operationCheckpoint(state,'pass').outcome.worker,false)
  assert.deepEqual([state.alloy,state.cores],[4,2])
  const result=settleOperation(state,OPERATIONS.pass,342.3,operationCheckpoint(state,'pass').outcome)
  assert.equal(result.challenge,'')
  assert.equal(operationCheckpoint(state,'pass'),null)
  assert.equal(operationCheckpoint(state,'archive').step,5)
})

test('a final battle retains the rescue result and invalid or old resume points are ignored',()=>{
  const state=reload({alloy:0,cores:0})
  for(const [id,outcome] of [['archive',{route:'outside'}],['forge',{health:.79}],['pass',{worker:true}]]){
    recordCheckpoint(state,id,13,300,outcome)
    const data=operationCheckpoint(reload(state),id)
    assert.deepEqual(data.outcome,outcome)
    for(const corrupt of [{time:-1},{time:null},{step:14},{step:'2'},{version:2},{outcome:{}}]){
      const broken={operationCheckpoints:{[id]:{...data,...corrupt}}}
      assert.equal(operationCheckpoint(broken,id),null)
    }
    const result=settleOperation(state,OPERATIONS[id],333,data.outcome)
    assert.equal(result.cores,OPERATIONS[id].cores+Number(id!=='archive'))
    assert.equal(operationCheckpoint(state,id),null)
  }
})

test('resuming a standard checkpoint after changing hangar difficulty cannot increase its payout',()=>{
  const state=reload({alloy:0,cores:0,difficulty:'standard',threatLevel:2})
  recordCheckpoint(state,'archive',6,295,{})
  state.difficulty='inferno'
  state.threatLevel=3
  const saved=operationCheckpoint(state,'archive')
  recordCheckpoint(state,'archive',7,399,{},saved)
  const next=operationCheckpoint(reload(state),'archive')
  assert.equal(next.difficulty,'standard')
  assert.equal(next.threatLevel,2)
  const payout=settleOperation(state,OPERATIONS.archive,881,{route:'inside'},next.difficulty)
  assert.equal(payout.alloy,OPERATIONS.archive.alloy)
  assert.equal(state.difficulty,'inferno')
  assert.equal(state.threatLevel,3)
})
