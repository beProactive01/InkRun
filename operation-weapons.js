// In instances each button press resolves a shot immediately. Budget the
// slower cannons for their long reloads. Free-flight projectiles are unchanged.
const impact = { railgun: 1.35, gauss_cannon: 1.4, solaris: 1.9, singularity: 3, burst_rifle: 1.1 }

export function shotDamage(weapon, damage, distance) {
  const pellets = weapon.id === 'scatter'
    ? Math.max(1, Math.round(weapon.pellets * Math.min(1, 48/distance)))
    : weapon.pellets
  return damage * pellets * (impact[weapon.id] || 1)
}

// Resolve secondary hits before a boss can spawn the next set of shield
// generators. A unit hit by both penetration and blast only takes one hit.
export function secondaryHits(weapon, origin, target, units, world, art, wound, damage) {
  if (!weapon.pierce && !weapon.splash) return
  const center = target.o.position
  const direction = center.clone().sub(origin)
  const distance = direction.length()
  direction.normalize()
  const reach = weapon.pierce ? world.distance(center,direction,Math.max(0,178-distance)) : 0
  if (reach > 0) art.line(center, center.clone().addScaledVector(direction,reach),weapon.color,.13,.14)
  if (weapon.splash) art.flash(center,weapon.color,weapon.splash*.23)
  for (const other of units.slice()) {
    if (other === target || other.device || other.immune || !other.hp) continue
    const delta = other.o.position.clone().sub(center)
    const range = delta.length()
    const along = delta.dot(direction)
    const through = along > 0 && along <= reach &&
      delta.lengthSq() - along*along <= (other.radius+weapon.hitR)**2
    if (!through && range > (weapon.vortex ? 16 : weapon.splash)) continue
    if (range && world.distance(center,delta.normalize(),range) < range-.01) continue
    if (weapon.vortex && other.kind === 'drone') {
      other.pull = { center: center.clone(), left: 1.6 }
      art.line(center,other.o.position,weapon.color,.08,.35)
    }
    if (through) wound(other,damage*.9,other.o.position)
    else if (range < weapon.splash) wound(other,damage*(.8-.45*range/weapon.splash),other.o.position)
  }
}

// Runs after patrol positions are computed. The pull peaks, then releases
// smoothly back to the moving patrol instead of permanently moving its anchor.
export function applyPull(unit,dt,world) {
  const pull=unit.pull
  if (!pull) return
  pull.left-=dt
  if (pull.left<=0) { unit.pull=null;return }
  const at=unit.o.position
  const delta=pull.center.clone().sub(at)
  const length=delta.length()
  if (length<=2) return
  const amount=(length-2)*Math.sin(Math.PI*pull.left/1.6)
  delta.normalize()
  if (world.distance(at,delta,amount)>=amount) at.addScaledVector(delta,amount)
}

// A diving animal can be between the follow camera and the suit. It must
// actually be in front of the suit and visible to both to become a target.
export function creatureInSight(world, camera, origin, front, point) {
  const ray=point.clone().sub(origin)
  if(ray.dot(front)<=0)return false
  for(const from of [origin,camera]){
    ray.subVectors(point,from)
    const length=ray.length()
    if(length<.01||world.distance(from,ray.multiplyScalar(1/length),length)<length-.08)return false
  }
  return true
}
