import { Vector3, CatmullRomCurve3 } from 'three'
import { ARCHIVE_RESCUE as train } from './archive-route.js'
import { ESCORT_PATH } from './forge-route.js'

const vector = xyz => new Vector3(...xyz)
const path = new CatmullRomCurve3(ESCORT_PATH.map(vector))
export const ESCORT_LENGTH = path.getLength()
export const ESCORT_SPEED = 10.5
export const SHIELD_RANGE = 22
export const FOLLOW_RANGE = 46

// Ahead of the ship the same curve also guides the interceptors, so they
// follow its turns without cutting through the central tower.
export function escortPose(progress, at, forward) {
  path.getPointAt(progress, at)
  path.getTangentAt(progress, forward)
}

function retire(unit) {
  unit.hp = 0
  unit.o.visible = false
}

export function trainRescue({ pos, spawn, art, sfx, subtitle, hurtPilot }) {
  const gates = ['inside', 'outside'].map(route => {
    const u = spawn('route', train[route][0], 1, route === 'inside' ? '车厢 · 供电' : '车顶 · 破锁', true)
    u.route = route
    return u
  })
  const run = {
    route: 'both', task: '进车厢或上车顶', capture: 0, progress: 0, warning: '',
    update, result: () => ({ route: run.route }),
  }
  let goal, locks, panel = 0, pulseSpent = false, reinforcement = false

  function select(gate) {
    run.route = gate.route
    for (const u of gates) retire(u)
    sfx.relayClear()
    if (run.route === 'inside') {
      subtitle('搜救队　飞到开关旁边，借你的电开门。',4,true)
      activatePanel()
    } else {
      subtitle('搜救队　两把锁都在车顶。别担心玻璃，尽管开火！',4,true)
      locks = train.outside.slice(1).map((xyz,i) => {
        const lock = spawn('seal', [xyz[0] + (i ? 5 : -5), 27, xyz[2]+(i ? 8 : 3)], 37, '车顶锁 '+(i+1), true)
        lock.door = true
        return lock
      })
      spawn('guard',[-6,36,-149],27)
      spawn('drone',[35,41,-162],18)
    }
  }

  function activatePanel() {
    pulseSpent = false
    run.capture = 0
    goal = spawn('switch', train.inside[++panel], 1, '电源 '+panel, true)
  }

  function extract() {
    run.pulse = null
    run.capture = 0
    run.progress = .65
    goal = spawn('capsule', train.exit, 1, '救生舱', true)
    spawn('guard',[-13,30,-201],27)
    spawn('drone',[28,35,-207],15)
    subtitle('搜救队　门开了！把我们接出去，名单也在舱里。')
    sfx.subBossAlert()
  }

  function update(dt) {
    run.warning = ''
    if (run.route === 'both') {
      const gate = gates.find(u => pos.distanceToSquared(u.o.position) <= 7.5 ** 2)
      if (gate) select(gate)
      else return
    }
    if (locks) {
      const n = locks.filter(u => !u.hp).length
      run.task = '打掉车顶锁　'+n+' / 2'
      run.progress = .1 + .275*n
      if (n === 2) { locks = null; extract() }
      return
    }
    const at = goal.o.position
    const distance = at.distanceTo(pos)
    const lifting = goal.kind === 'capsule'
    const range = lifting ? 14 : 8
    if (distance <= range) {
      run.capture = Math.min(1, run.capture + dt/(lifting ? 10 : 4.5))
      if (distance > 2) art.line(pos,at,0x78efff,.058,.075)
    }
    const pct = Math.floor(run.capture*100)+'%'
    if (lifting) {
      run.task = distance <= range ? '接回队员　'+pct : '飞到救生舱 14 米内'
      run.progress = .65 + .35*run.capture
      if (!reinforcement && run.capture >= .43) {
        reinforcement = true
        spawn('drone',[9,14,-222],18)
        spawn('drone',[-23,22,-185],18)
        subtitle('影隼　名单背面有我妈的签名。等等，还有一行字……')
      }
      if (run.capture === 1) { run.done = true; sfx.relayClear() }
      return
    }
    run.task = distance <= range ? '供电 '+panel+'/2　'+pct : '飞到 '+panel+' 号电源 8 米内'
    run.progress = .1 + .275*(panel-1+run.capture)
    if (!pulseSpent && run.capture >= .25) {
      pulseSpent = true
      run.pulse = { anchor: at.clone(), radius: 8, left: 1.95 }
      sfx.sniperWarn()
    }
    if (run.pulse) {
      const pulse = run.pulse
      pulse.left -= dt
      run.warning = distance < pulse.radius ? '电源漏电　离开红圈或闪避　'+Math.max(0,pulse.left).toFixed(1)+'s' : '已避开漏电区域'
      if (pulse.left <= 0) {
        if (distance < pulse.radius) hurtPilot(225)
        art.flash(at,0x78deff,3)
        sfx.shieldBreak()
        run.pulse = null
      }
    }
    if (run.capture === 1) {
      retire(goal)
      sfx.relayClear()
      if (panel === 1) activatePanel()
      else extract()
    }
  }
  return run
}

export function boatRescue({ pos, spawn, art, sfx, subtitle, map }) {
  const boat = spawn('boat', ESCORT_PATH[0], 600, '救生艇', true)
  const at = boat.o.position, forward = new Vector3()
  const run = {
    boat, velocity:new Vector3(), task: '靠近救生艇', progress: 0, capture: 0, wave: 0, warning: '', guarded: false,
    update, draw, hit, salvage, follow, result: () => ({ health: boat.hp/boat.max }),
  }
  const raiders = []
  const stops = [.34, .69, 1]
  let next = .015, damaged = false, repaired = 0
  escortPose(0,at,forward)
  // Only acquire the tow under the shield. Let the suit accelerate through
  // the first few metres without unlatching. Damage still uses the real range.
  let linked = false
  const offset = new Vector3()
  function follow(wanted, manual) {
    offset.subVectors(at,pos)
    const d = offset.length()
    linked = !manual && d <= SHIELD_RANGE + (linked ? 4 : 0)
    if (!linked) return
    wanted.copy(run.velocity)
    if (d > 18) wanted.addScaledVector(offset,Math.min(9,2*(d-18))/d)
  }
  function draw(t) {
    map.escort.update(t,at,forward,boat.hp/boat.max)
    boat.halo.visible = run.guarded
  }
  function hit(amount) {
    boat.hp = Math.max(0,boat.hp - amount*(run.guarded ? .4 : 1))
    art.flash(at,run.guarded ? 0x8bffff : 0xff613b,2.7)
    sfx.shieldHit()
    if (!damaged && boat.hp < boat.max*.5) {
      damaged = true
      subtitle('艇长　船身快撑不住了！靠近点，借我们挡一挡！')
    }
  }
  function salvage(enemy) {
    if (boat.hp <= 0 || boat.hp >= boat.max || pos.distanceTo(enemy.o.position) > 22) return
    boat.hp = Math.min(boat.max, boat.hp + boat.max*.08)
    repaired = 1.6
    art.line(enemy.o.position,at,0x55ffb9,.11,.38)
    art.flash(at,0x55ffb9,3.8)
    sfx.shieldRecharge()
  }
  function ambush() {
    run.wave++
    raiders.length = 0
    for (const side of run.wave === 3 ? [-1,1,0] : [-1,1]) {
      const heavy = !side || (run.wave === 2 && side === 1)
      const u = spawn(heavy?'guard':'drone',at.toArray(),heavy ? 32 : 21,'拦截机',false)
      u.huntsBoat = true
      u.lane = side
      u.cd = 1.8+raiders.length*.51
      raiders.push(u)
    }
    sfx.subBossAlert()
    if (run.wave === 2) subtitle('艇长　前面有人在给我们开闸。值班室里还有人！')
    if (run.wave === 3) subtitle('影隼　值班室，听到请回答！……妈，是你吗？')
  }

  function update(dt,t) {
    const d = pos.distanceTo(at)
    run.guarded = d <= SHIELD_RANGE
    const apart = d > FOLLOW_RANGE
    const blocked = run.wave && run.progress >= stops[run.wave-1] && raiders.some(u=>u.hp>0)
    if (!apart && !blocked) {
      run.progress = Math.min(stops[Math.max(0,run.wave-1)], run.progress + dt*ESCORT_SPEED/ESCORT_LENGTH)
      if (run.wave < stops.length && run.progress >= next && !raiders.some(u=>u.hp>0)) {
        ambush()
        next = stops[run.wave-1]
      }
    }
    run.velocity.copy(at)
    escortPose(run.progress,at,forward)
    run.velocity.sub(at).multiplyScalar(dt>0?-1/dt:0)
    for (const u of raiders) {
      if (!u.hp) continue
      const ahead = Math.min(1, run.progress + .114)
      const point = path.getPointAt(ahead,u.o.position)
      const side = u.lane*(11+Math.sin(t*1.3)*3)
      point.x -= side*forward.z
      point.z += side*forward.x
      point.y += (u.lane ? 8 : 23) + 3*Math.sin(t+u.lane)
      if (ahead === 1) point.z -= 6
    }
    const remaining = raiders.filter(u=>u.hp>0).length
    run.capture = boat.hp/boat.max
    run.task = apart ? '返回救生艇旁' : blocked ? '击毁拦截机　'+remaining : '护送　'+Math.floor(run.progress*100)+'%'
    repaired = Math.max(0,repaired - dt)
    run.warning = apart ? '救生艇已停下，等你回来' : repaired ? '近距离击毁拦截机，救生艇已修复' : ''
    if (!apart && run.progress >= 1 && !remaining && boat.hp>0) {
      run.done = true
      sfx.relayClear()
    }
  }
  return run
}
