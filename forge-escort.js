import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ESCORT_PATH } from './forge-route.js'

const V = (...p) => new T.Vector3(...p)
const { sin, cos, PI } = Math
const sides = [-1, 1]

export function buildEscort(scene, far, kit, paint) {
  const { use, box, beam, pipe, stamp } = kit
  const { ink, hull, deck, red, ochre, lamp, arc } = paint
  const white = 0xfff2d6, trim = 0x9ba7bc, glass = 0x143349
  const craft = new T.Group(), approach = new T.Group()
  scene.add(craft, approach)
  const endpoint = V(...ESCORT_PATH.at(-1))

  // The workshop's octagonal hull sections run along the keel. The bow faces -Z.
  use(craft)
  const joint = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), PI / 2)
  function shell(color, x, y, z, wide, tall, length, taper = 1) {
    const g = new T.CylinderGeometry(taper, 1, 1, 8, 1, false, PI / 8)
    stamp(g, color, V(x, y, z), V(wide, length, tall), joint)
  }
  shell(ink, 0, 0, 0, 2.24, 2.02, 8.4)
  shell(white, 0, 0, -.1, 2.35, 2.13, 7.8)
  shell(red, 0, 0, -3.44, 2.38, 2.17, .84)
  shell(white, 0, -.11, -4.74, 1.24, 1.03, 1.66, 1.84)
  shell(glass, 0, .66, -4.55, 1.37, .84, 1.35, 1.56)
  box(arc, 0, .9, -5.24, 2.3, .38, .1)
  box(ink, 0, .91, -5.3, .1, .46, .1)
  shell(ochre, 0, -.24, -5.6, 1.16, .89, .41)
  box(ink, 0, -.31, -5.83, 1.75, .78, .1)
  box(arc, 0, -.22, -5.92, 1.24, .22, .12)
  shell(red, 0, 0, 3.52, 2.4, 2.2, .97)
  shell(trim, 0, 0, 4.41, 2.17, 1.91, .83, .78)
  shell(ink, 0, 0, 4.87, 1.7, 1.54, .31)
  shell(hull, 0, 0, 5.06, 1.43, 1.29, .15)
  box(ink, 0, 0, 5.16, .09, 2.36, .1)
  box(red, 0, -.39, 5.23, 1.33, 1.13, .13)
  box(white, 0, -.39, 5.33, .33, .92, .12)
  box(white, 0, -.39, 5.34, .93, .33, .12)
  box(ink, 0, 1.91, .8, 1.84, .32, 4.92)
  box(red, 0, 2.12, .62, 1.61, .31, 4.24)
  box(white, 0, 2.3, .45, 1.24, .1, .38)
  box(white, 0, 2.31, .45, .38, .1, 1.24)
  const lights = [], exhaust = []
  for (const s of sides) {
    // Side windows, passenger door and recessed rear hatch.
    box(ink, s * 2.18, .57, 0, .14, 1.28, 5.83)
    for (const z of [-2.16, -.87, .42, 2.17]) {
      box(glass, s * 2.26, .57, z, .12, 1.04, 1.1)
      box(arc, s * 2.33, .62, z, .05, .72, .87)
      box(white, s * 2.36, .87, z, .06, .17, .87)
    }
    for (const z of [1.31, 2.98]) box(hull, s * 2.2, 0, z, .12, 2.08, .11)
    box(ink, s * .55, .59, 5.18, .8, .72, .14)
    box(arc, s * .55, .62, 5.26, .62, .52, .11)
    box(ochre, s * 1.29, -.22, 5.14, .17, 1.13, .19)
    box(deck, s * 1.22, -1.76, .47, .32, .53, 6.14)
    // Turbines with intake vanes, ceramic shrouds and swept vertical fins.
    const x = s * 2.81
    beam(ink, [s * 1.4, -.82, .6], [s * 3, -.58, .6], .81, 4.3)
    shell(ink, x, -.57, .72, .97, .98, 7.12)
    shell(red, x, -.57, .44, 1.05, 1.07, 5.91)
    shell(white, x, -.57, -1.16, 1.11, 1.12, 1.87)
    shell(ochre, x, -.57, -2.65, 1.04, 1.06, .4)
    shell(ink, x, -.57, -2.87, .83, .85, .14)
    for (const dy of [-.34, 0, .34]) box(deck, x, -.57+dy, -2.99, 1.27, .17, .2, 0, .25)
    box(hull, x+s*1.02, -.52, 1.18, .15, .68, 2.1)
    for (const z of [.54, 1.1, 1.66]) box(ochre, x+s*1.13, -.5, z, .15, .61, .26, 0, -.45)
    pipe(deck, [[x, .09, -2.45], [x,.55,-1.54], [x,.55,.33], [x,.4,1.73]], .12)
    shell(hull, x, -.57, 3.72, 1.1, 1.12, .87, .87)
    for (const z of [3.57, 3.85, 4.08]) shell(trim, x, -.57, z, 1.09, 1.08, .1)
    shell(arc, x, -.57, 4.35, .78, .79, .23)
    shell(lamp, x, -.57, 4.5, .54, .54, .12)
    beam(hull, [x, -.54, 1.66], [s * 3.35, 1.33, 3.83], .44, 1.24)
    box(ochre, s * 3.34, 1.28, 3.69, .45, .27, 1.41)
    lights.push(new T.BoxGeometry(.49, .16, .86).translate(s * 3.34, 1.51, 3.94))
    lights.push(new T.BoxGeometry(.75, .2, .22).translate(s * 1.27, .03, 4.98))
    // A hot core cools into a translucent blue tip.
    const jet = new T.CylinderGeometry(.04, .74, 1, 12, 4, true)
    const colors = []
    const { position } = jet.attributes
    for (let i = 0; i < position.count; i++) {
      const u = position.getY(i) + .5
      colors.push(.72 * (1-u)**5, .92 - .73*u, 1, (1-u)**1.5)
    }
    jet.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
    exhaust.push(jet.translate(0, .5, 0).rotateX(PI/2).translate(x, -.57, 0))
  }
  lights.push(new T.BoxGeometry(1.27, .27, .71).translate(0, 2.39, 2.4))
  const signal = new T.MeshBasicMaterial({ color: arc })
  const wake = new T.Mesh(mergeGeometries(exhaust), new T.MeshBasicMaterial({
    transparent: true, vertexColors: true, depthWrite: false, side: T.DoubleSide,
  }))
  wake.position.z = 4.51
  craft.add(wake, new T.Mesh(mergeGeometries(lights), signal))

  // Keep the physical gantry outside the playable rim. Only the projected
  // approach markers reach into the combat space, below the shuttle's keel.
  use(far)
  const z = endpoint.z - 34
  box(ink, 0, 56, z, 44, 4, 16)
  box(deck, 0, 58.3, z, 46, 1.2, 16.8)
  box(ochre, 0, 57, z+8, 42, 1.2, 1.1)
  for (const s of sides) {
    const x = 19 * s
    box(ink, x, 51, z, 6, 74, 12)
    box(red, x, 51, z+5.9, 5.2, 70, 1.8)
    beam(deck, [x, 31, z], [s * 7, 55, z], 3, 5)
    box(ink, x, 70, z+7, 3.9, 24, 2.1)
    box(ochre, x, 70, z+8.1, 1.2, 22, .4)
    box(white, x, 84, z, 6.4, 3.2, 13)
    box(ink, x, 84, z+6.65, 5.3, 1.97, .7)
    for (const dx of [-1.2, 1.2]) box(lamp, x+dx, 84, z+7, 1.83, .78, .45)
    box(red, x, 88, z, 7.4, 3.2, 14)
    box(lamp, x, 90, z, 2.4, .95, 3)
    beam(red, [x, 79, z], [s*11, 86, z], 3, 9)
    beam(ochre, [x, 79, z+4.6], [s*11, 86, z+4.6], .84, .64)
    pipe(trim, [[x,61,z+2],[x+s*5,61,z+2],[x+s*6,57,z+2],[x+s*6,21,z+2],[x,20,z+2]], 1.15)
    for (const k of [0, 1, 2, 3, 4]) box(ochre, s*(6+k*2.3), 86, z+6.22, .88, 2.16, .37, -.51)
    for (const k of [20, 35, 51]) box(deck, x, k, z, 7.4, 2.6, 14)
    for (const k of [0, 1, 2]) beam(arc, [x-2*s, 65+k*5, z+8.65], [x+2*s, 67+k*5, z+8.65], .96)
  }
  box(ink, 0, 86, z, 38, 4.2, 11)
  box(red, 0, 86, z+5.4, 35, 2.1, 1.6)
  box(ink, 0, 86, z+6, 9.1, 8.6, 2.3)
  box(arc, 0, 86, z+7.4, 1.8, 6.3, .65)
  box(arc, 0, 86, z+7.4, 6.3, 1.8, .65)
  approach.position.copy(endpoint)
  const guide = new T.MeshBasicMaterial({ color: arc, side: T.DoubleSide, transparent: true, depthWrite: false })
  const apron = [new T.RingGeometry(7.55, 8, 64).rotateX(-PI/2)]
  for (const s of sides) for (let i=0; i<6; i++) {
    apron.push(new T.BoxGeometry(.47,.15,2.5).translate(7*s,0,-7-i*4))
  }
  const runway = new T.Mesh(mergeGeometries(apron), guide)
  runway.position.y = -5
  approach.add(runway)
  const circle = new T.Mesh(new T.RingGeometry(11.5, 12.05, 64), guide)
  circle.position.z = -24
  approach.add(circle)
  const desired = new T.Quaternion(), attitude = new T.Euler(0, 0, 0, 'YXZ')
  let lastT = null, bank = 0
  function hide() {
    craft.visible = approach.visible = false
    lastT = null
    bank = 0
  }
  hide()
  function update(t, position, direction, health = 1) {
    const dt = lastT === null ? 1 : Math.max(0, t - lastT)
    lastT = t
    craft.visible = approach.visible = true
    craft.position.copy(position)
    craft.position.y += .12 * sin(t * 2.6)
    if (direction.lengthSq() > .00001) {
      const yaw = Math.atan2(-direction.x, -direction.z)
      const pitch = Math.atan2(direction.y, Math.hypot(direction.x, direction.z))
      // Bank into turns, then ease level on the straight approach.
      const turn = dt < .25 ? sin(yaw - attitude.y) : 0
      bank = T.MathUtils.clamp(bank * Math.exp(-3.6*dt) + 1.45*turn, -.32, .32)
      attitude.set(pitch, yaw, bank + .028*sin(t*1.6), 'YXZ')
      craft.quaternion.slerp(desired.setFromEuler(attitude), 1-Math.exp(-dt*9))
    }
    const range = position.distanceTo(endpoint)
    wake.scale.z = (1.5 + 4.1 * T.MathUtils.smoothstep(range, 0, 16)) * (.95+.04*sin(38*t))
    guide.opacity = .73 + .22*sin(5*t)
    signal.color.setHex(health > .55 ? arc : health > .27 ? ochre : 0xff1544)
    if (health <= .55) signal.color.multiplyScalar(.16+.84*(.5+.5*cos(t*(health>.27?7:14))))
  }
  return { update, hide }
}
