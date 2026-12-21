// node tools/creature-motion.mjs [path/to/creature-combat.js] [--json]
// Measure the first 1.7 s after a dive. The pilot stays fixed in open air.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { Vector3 } from 'three'

const args = process.argv.slice(2)
const modulePath = args.find(arg => arg !== '--json')
const { animateCreature, creaturePool, species } = await import(
  modulePath ? pathToFileURL(modulePath) : '../creature-combat.js'
)
const noop = () => {}

function measure(id, large, hz, distance) {
  const pool = creaturePool(id, resource => resource)
  const u = { ...pool.borrow(large), hp:100, base:0, cd:0, home:new Vector3() }
  u.o.position.copy(u.home)
  let hits = 0, frame = 0
  const env = {
    id, pos:new Vector3(0, 0, distance), vel:new Vector3(),
    world:{ distance:(_origin, _dir, range) => range },
    art:{ line:noop, flash:noop, breath:noop },
    sfx:{ creature:noop }, emit:noop, hurtPilot:() => hits++,
  }
  const advance = () => animateCreature(u, 1/hz, ++frame/hz, env)
  const label = `${species(id,large)} ${hz} Hz ${distance} m`
  while (!u.attack && frame < 5*hz) advance()
  assert.ok(u.attack, label+' did not attack')
  while (u.attack && frame < 10*hz) advance()
  assert.ok(!u.attack && hits > 0, label+' did not finish a successful dive')

  // The last attack frame provides just the starting transform. All
  // displacements and angles below belong to subsequent frames.
  const lastPos = u.o.getWorldPosition(new Vector3())
  const lastDir = u.o.getWorldDirection(new Vector3())
  const pos = new Vector3(), dir = new Vector3()
  let step = 0, turn = 0
  for (let i=0; i<Math.round(1.7*hz); i++) {
    advance()
    assert.ok(!u.attack, label+' started another attack in the return window')
    u.o.getWorldPosition(pos)
    u.o.getWorldDirection(dir)
    step = Math.max(step, pos.distanceTo(lastPos))
    turn = Math.max(turn, dir.angleTo(lastDir))
    lastPos.copy(pos)
    lastDir.copy(dir)
  }
  assert.ok(Number.isFinite(step+turn), label+' produced an invalid transform')
  return {
    species:species(id,large), hz, distance,
    peakMps:step*hz, peakMPerFrame:step, peakDegPerSec:turn*hz*180/Math.PI,
  }
}

const rows = []
for (const [id, large] of [['archive',true], ['forge',false], ['pass',false]]) {
  for (const hz of [30,60,120]) {
    for (const distance of [35,55,75]) rows.push(measure(id,large,hz,distance))
  }
}
if (args.includes('--json')) console.log(JSON.stringify(rows, null, 2))
else console.table(rows.map(({ species,hz,distance,peakMps,peakMPerFrame,peakDegPerSec }) => ({
  species, Hz:hz, 'start m':distance,
  'peak m/s':peakMps.toFixed(2), 'max m/frame':peakMPerFrame.toFixed(3),
  'peak deg/s':peakDegPerSec.toFixed(2),
})))
