// Run with node tools/operation-map.mjs. Exercise real collision geometry
// without WebGL, textures, audio, storage or a running overworld.
import assert from 'node:assert/strict'
import * as T from 'three'
import { bindWorld, followCamera } from '../collision.js'
import { buildPass } from '../instance-pass.js'
import { messengerPath } from '../pass-art.js'
import { PASS } from '../pass-mission.js'
import { buildArchive } from '../instance-archive.js'
import { buildForge } from '../instance-forge.js'
import { OPERATIONS, STAGE_COUNT } from '../instance-content.js'
import * as tunnel from '../sector-archive.js'
import * as foundry from '../sector-forge.js'
import * as summit from '../sector-pass.js'
import { SECTORS } from '../sector-content.js'
import { buildWilderness } from '../wild-world.js'
import { TRAILS } from '../wild-routes.js'
import { FIELD } from '../wild-story.js'
import { ARCHIVE_RESCUE as rail } from '../archive-route.js'
import { ESCORT_PATH } from '../forge-route.js'
import { escortPose } from '../operation-rescue.js'
import { cinematicCamera } from '../operation-camera.js'

const vec = p => new T.Vector3(...p)

function inspectWorld(id, scene, solids, includeScenery = false) {
  assert.equal(solids.parent, scene)
  const materials = new Set()
  const rotors = []
  // The second pass includes fine meshes such as coral branches and wires.
  // Camera-relative skies, shafts of light and particles have no solid volume.
  const root = includeScenery ? scene : solids
  root.traverse(o => {
    if (o.isMesh && (!includeScenery || o.material.depthWrite)) materials.add(o.material)
    if (o.userData.windRotor) rotors.push(o)
  })
  assert.ok(materials.size > 0)
  const world = bindWorld(root, [...materials])
  const { tree, distance } = world
  const follow = followCamera(world)
  // Rotating dishes are excluded from the static collision tree. Bound their
  // entire rotation about the pivot, including an off-centre local mesh.
  const moving = rotors.map(rotor => {
    const { radius, center } = rotor.geometry.boundingSphere
    return new T.Sphere(rotor.getWorldPosition(new T.Vector3()), radius + center.length())
  })

  function clearance(point, radius, label) {
    let nearest = tree.closestPointToPoint(point).distance
    for (const sphere of moving) nearest = Math.min(nearest, sphere.distanceToPoint(point))
    assert.ok(nearest > radius, `${id} ${label} has ${nearest} m of clearance, needs ${radius} m`)
    return nearest
  }

  // Continuous swept sphere test. Thin beams can disappear between
  // regularly spaced samples along a straight fly-through.
  function sweep(start, end, radius, label, search = radius) {
    const segment = new T.Line3(start, end)
    const bounds = new T.Box3().setFromPoints([start, end]).expandByScalar(search)
    let nearest = Infinity
    tree.shapecast({
      intersectsBounds: box => box.intersectsBox(bounds),
      intersectsTriangle: triangle => {
        nearest = Math.min(nearest, triangle.closestPointToSegment(segment))
        return nearest <= radius
      },
    })
    for (const sphere of moving) {
      const closest = segment.closestPointToPoint(sphere.center, true, new T.Vector3())
      nearest = Math.min(nearest, sphere.distanceToPoint(closest))
    }
    assert.ok(nearest > radius, `${id} blocked ${label}: ${start.toArray()} -> ${end.toArray()} at ${nearest} m`)
    return nearest
  }

  const cam = new T.PerspectiveCamera(61, 16 / 9, 0.12, 1700)
  const rig = new T.Group()
  function view(from, to, yaw) {
    rig.position.copy(from)
    if (yaw === undefined) {
      cam.position.copy(from)
      cam.lookAt(to)
      rig.quaternion.copy(cam.quaternion)
    } else rig.rotation.set(0, yaw, 0, 'YXZ')
    assert.ok(follow(cam, rig, 1) > 5, `${id} shortened camera boom`)
    sweep(from, cam.position, 0.3, 'camera boom')
    sweep(cam.position, to, 0.1, 'line of sight')
    const ndc = to.clone().project(cam)
    assert.ok(Math.max(Math.abs(ndc.x), Math.abs(ndc.y), Math.abs(ndc.z)) < 1,
      `${id} objective ${to.toArray()} outside view`)
  }
  return { tree, distance, cam, sweep, clearance, view }
}

for (const [id, build] of [['archive', buildArchive], ['forge', buildForge], ['pass',buildPass]]) {
  const scene = new T.Scene()
  const { solids, update } = build(scene)
  const def = OPERATIONS[id]
  const { distance, cam, sweep, clearance, view } = inspectWorld(id, scene, solids)
  const events = id === 'pass' ? [PASS.mines,PASS.circuit,[PASS.worker,PASS.lever],[def.bossPos]] : id === 'archive'
    ? [[def.recordPos], def.sealPositions, [...rail.inside, rail.exit], [def.bossPos]]
    : [def.pumpPositions, [def.linkPos], ESCORT_PATH, [def.bossPos]]
  assert.equal(def.checkpoints.length, events.length)

  let last, minSpawn = Infinity, minTarget = Infinity, minCamera = Infinity
  for (const [stage, targets] of events.entries()) {
    update(8 + stage, id==='pass'?stage:stage>1?stage-1:stage, 0.5)
    const start = vec(def.checkpoints[stage])
    minSpawn = Math.min(minSpawn, clearance(start, 5, `spawn ${stage}`))
    if (last && stage<3) sweep(last, start, 2, 'stage change')
    // Stage retries face north, except for the small forge link correction
    // and the boss arena where the pilot spawns already facing the boss.
    if (stage < 2 && id!=='pass') view(start, vec(targets[0]), id === 'forge' && stage === 1 ? 0.1 : 0)
    last = start
    for (const pos of targets) {
      const end = vec(pos)
      const radius = stage === 3 ? 17 : 5
      minTarget = Math.min(minTarget, clearance(end, radius, `objective ${pos}`))
      sweep(last, end, 2, 'approach')

      view(last, end)
      last = end
    }
  }
  if (id === 'archive') {
    for(const path of [rail.inside, rail.outside]) {
      last = vec(rail.entry)
      for(const waypoint of [...path, rail.exit]) {
        const end = vec(waypoint)
        sweep(last,end,5,'rescue route')
        view(last,end)
        last=end
      }
    }
  } else if(id==='pass'){
    for(const [k,target] of PASS.circuit.entries()) {
      const prev=k===0?def.checkpoints[1]:PASS.circuit[k-1]
      sweep(vec(prev),vec(target),4,'transfer cable')
    }
  } else {
    const point = new T.Vector3(), direction = new T.Vector3()
    last = vec(ESCORT_PATH[0])
    for(let i=1; i<=256; i++) {
      escortPose(i/256,point,direction)
      sweep(last,point,7,'boat hull')
      last.copy(point)
      assert.ok(Math.abs(direction.length()-1)<.001)
    }
  }
  update(12, 3, 1)
  for (const reel of ['intro', 'rescue', 'climax', 'outro']) {
    for (let frame = 0; frame <= 120; frame++) {
      cinematicCamera(cam, def, reel, frame, 120)
      const label = `${reel} frame ${frame}`
      minCamera = Math.min(minCamera, clearance(cam.position, 1, label))
      const near = distance(cam.position, cam.getWorldDirection(new T.Vector3()), 20)
      assert.equal(near, 20, `${id} ${label} is occluded at ${near} m`)
      if (id==='pass' && reel==='outro') {
        const u=frame/120
        const bird=messengerPath.getPoint(u)
        clearance(bird, 4.8, 'returning eagle '+frame)
        if(u>=.36 && u<=.75){
          sweep(cam.position,bird,.1,'eagle view')
          const ndc=bird.project(cam)
          assert.ok(Math.abs(ndc.y)<.74 && Math.abs(ndc.x)<.95, 'eagle outside frame '+frame)
        }
      }
      if (reel === 'climax') sweep(cam.position, vec(def.bossPos), 0.2, label)
    }
  }
  console.log(`${id} · ${events.length} spawns, ${events.flat().length} objectives, 484 cinematic views`,
    { spawn: minSpawn.toFixed(1), objective: minTarget.toFixed(1), cinematic: minCamera.toFixed(1) })
}

// The new districts share boundaries within a chapter, never between maps.
// Check the actual, transformed collision meshes and route shapes separately.
const layouts = []
function checkLayout(id, tree, lengths) {
  const mesh = Buffer.from(tree.geometry.attributes.position.array.buffer)
  for (const previous of layouts) {
    assert.ok(!previous.mesh.equals(mesh), id + ' reuses collision layout from ' + previous.id)
    assert.notDeepEqual(lengths, previous.lengths, id + ' repeats the route in ' + previous.id)
  }
  layouts.push({ id, mesh, lengths })
}

function checkRoutes(id, routes, map, space, field = false) {
  const { clearance, sweep, view } = space
  const lengths = []
  let direction, minBattle = Infinity
  const gate = field ? 20 : 14
  const arena = field ? 35 : 22
  const corridor = field ? 14 : 10
  let minGate = Infinity, minPath = Infinity
  for (const [leg, { name, path }] of routes.entries()) {
    assert.equal(path.length, field ? 11 : 7, name)
    if (leg) assert.deepEqual(path[0], routes[leg - 1].path.at(-1), name + ' disconnected')
    const points = path.map(vec)
    minGate = Math.min(minGate, clearance(points[0], gate, name + ' restart'))
    for (let i = 1; i < points.length; i++) {
      map.update(leg * 50 + i * 6, leg, i / (points.length - 1))
      const from = points[i - 1], to = points[i], label = name + ' / ' + i
      const delta = to.clone().sub(from)
      const length = delta.length()
      if (!field) assert.ok(length >= 45 && length <= 110, label + ' flight distance ' + length)
      assert.ok(Math.abs(delta.y) / length <= Math.sin(T.MathUtils.degToRad(48)), label + ' too steep')
      if (direction) assert.ok(direction.angleTo(delta) <= T.MathUtils.degToRad(100), label + ' turn too tight')
      direction = delta
      lengths.push(length)
      const radius = i % 2 ? gate : arena
      const gap = clearance(to, radius, label)
      if (i % 2) minGate = Math.min(minGate, gap)
      else minBattle = Math.min(minBattle, gap)
      // A segment cannot be further from the nearest obstacle than either
      // endpoint. Shrink the search box once an even closer pass is found.
      minPath = Math.min(minPath, sweep(from, to, corridor, label, Math.min(minPath, gap)))
      view(from, to)
      view(to, from)
      // A drift site replaces the middle waypoint with two offset pods.
      // Cover both approaches and both exits, including the elevated detour.
      if (field && i % 2 && FIELD[id].beats[leg][1][(i - 1) / 2] === 'drift') {
        const end = points[i + 1]
        const right = end.clone().sub(to).cross(new T.Vector3(0, 1, 0)).normalize()
        for (const side of [-1, 1]) {
          const pod = to.clone().addScaledVector(right, 18 * side)
          if (side < 0) pod.y += 15
          const gap = clearance(pod, gate, label + ' supply pod')
          minGate = Math.min(minGate, gap)
          for (const [start, finish] of [[from, pod], [pod, end]]) {
            minPath = Math.min(minPath, sweep(start, finish, corridor, label, Math.min(minPath, gap)))
            view(start, finish)
          }
        }
      }
    }
  }
  const length = lengths.reduce((sum, n) => sum + n, 0)
  const minimum = field ? 8000 : 2000
  assert.ok(length >= minimum, id + ' route shorter than ' + minimum + ' m')
  return { lengths, metres:length.toFixed(1), gate:minGate.toFixed(1),
    encounter:minBattle.toFixed(1), corridor:minPath.toFixed(1) }
}

function checkTransfer(def, routes, map, space, reel) {
  const { distance, cam, sweep, clearance } = space
  let minCamera = Infinity
  // Only the cut at halfway is discontinuous. Check the path of the camera
  // between adjacent samples, as well as looking out from each position.
  let eye
  for (let frame = 0; frame <= 120; frame++) {
    map.update(7.2 * frame / 120, reel === 'back' ? 3 : 0, 0)
    cinematicCamera(cam, def, reel, frame, 120, routes)
    const label = def.id + ' ' + reel + ' frame ' + frame
    minCamera = Math.min(minCamera, clearance(cam.position, 1, label))
    if (eye && frame !== 60) sweep(eye, cam.position, 1, label)
    eye = cam.position.clone()
    const forward = cam.getWorldDirection(new T.Vector3())
    assert.equal(distance(eye, forward, 20), 20, label + ' occluded')
  }
  return minCamera.toFixed(1)
}

for (const [id, { routes, buildSector }] of Object.entries({ archive:tunnel, forge:foundry, pass:summit })) {
  const scene = new T.Scene()
  const map = buildSector(scene)
  const space = inspectWorld(id, scene, map.solids)
  const def = OPERATIONS[id]
  const trails = TRAILS[id]
  assert.deepEqual([def.checkpoints.length, routes.length, trails.length], [4, 5, 5])
  assert.equal(routes.length + def.checkpoints.length + trails.length, STAGE_COUNT)
  assert.deepEqual(SECTORS[id].sites.map(s => s.length), routes.map(r => (r.path.length - 1) / 2))
  assert.deepEqual(FIELD[id].beats.map(beat => beat[1].length), trails.map(r => (r.path.length - 1) / 2))
  const { lengths, ...summary } = checkRoutes(id, routes, map, space)
  checkLayout(id, space.tree, lengths)
  console.log(`${id} · ${routes.length} districts, ${lengths.length} clear paths, 242 transfer views`,
    { ...summary, transfer:checkTransfer(def, routes, map, space, 'transfer'),
      back:checkTransfer(def, routes, map, space, 'back') })
  map.dispose?.()
  space.tree.geometry.dispose()

  const outside = new T.Scene()
  const wild = buildWilderness(outside, id)
  let solidCount
  for (const includeScenery of [false, true]) {
    const label = id + (includeScenery ? ' scenery' : ' wilderness')
    const world = inspectWorld(label, outside, wild.solids, includeScenery)
    const { lengths, ...clearances } = checkRoutes(id, trails, wild, world, true)
    const count = world.tree.geometry.attributes.position.count
    if (includeScenery) {
      assert.ok(count > solidCount, label + ' missing decorative meshes')
    } else {
      solidCount = count
      checkLayout(label, world.tree, lengths)
    }
    console.log(label + ' · ' + lengths.length + ' paths + supply detours, 121 transfer views',
      { ...clearances, wild:checkTransfer(def, trails, wild, world, 'wild') })
    world.tree.geometry.dispose()
  }
  wild.dispose?.()
}
